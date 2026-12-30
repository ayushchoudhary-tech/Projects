import { describe, expect, it } from "vitest";
import { TAG_LABELS } from "@/modules/resources/data";
import { getSyllabi } from "@/modules/syllabus/data";
import {
  bankCoverage,
  getQuestions,
  questionsForMode,
  significantWords,
  tagsForPaperSubject,
  topicAffinity,
} from "../bank";
import { apportion, generatePaper, makeRng, paperSections, resolveQuotas, shuffle } from "../generator";
import { findSyllabusSubject, getPatternById, getPatterns, getPatternsForSyllabus } from "../patterns";
import { MIN_TOPIC_SAMPLE, outcomeOf, scoreQuestions } from "../scoring";
import { remainingSeconds, summarise, weakTopicsAcrossAttempts } from "../attempts";
import type { AnswerMap, Attempt, ExamPattern, PaperQuestion, Question } from "../types";

const patterns = getPatterns();
const questions = getQuestions();

// --------------------------------------------------------------------------
// Config integrity — the same sourcing policy the other configs are held to.
// --------------------------------------------------------------------------

describe("exam-pattern config integrity (data policy)", () => {
  it("every pattern cites an official source and a verification date", () => {
    const officialHosts = [
      "upsc.gov.in",
      "joinindianarmy.nic.in",
      "indianairforce.nic.in",
      "careerairforce.gov.in",
      "joinindiannavy.gov.in",
      "ssc.gov.in",
      "territorialarmy.in",
    ];
    for (const p of patterns) {
      const host = new URL(p.source_url).hostname.replace(/^www\./, "");
      expect(officialHosts, `${p.id} must cite an official source`).toContain(host);
      expect(p.last_verified, `${p.id} last_verified`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(p.source_section.length, `${p.id} source_section`).toBeGreaterThan(10);
      expect(p.verification_note.length, `${p.id} verification_note`).toBeGreaterThan(10);
    }
  });

  it("marking scheme is fully specified and internally consistent", () => {
    for (const p of patterns) {
      expect(p.total_questions, `${p.id} questions`).toBeGreaterThan(0);
      expect(p.duration_minutes, `${p.id} duration`).toBeGreaterThan(0);
      expect(p.marks_per_correct, `${p.id} marks_per_correct`).toBeGreaterThan(0);
      expect(p.negative_marks_per_wrong, `${p.id} negative marks`).toBeGreaterThan(0);
      // Every scheme in the config deducts less for a wrong answer than it awards
      // for a right one; a config that inverted this would be a data error.
      expect(p.negative_marks_per_wrong, `${p.id}`).toBeLessThan(p.marks_per_correct);
      expect(p.marks_derivation.length, `${p.id} marks_derivation`).toBeGreaterThan(10);
    }
  });

  it("per-question marks agree with the published paper totals", () => {
    for (const p of patterns) {
      const derived = p.total_marks / p.total_questions;
      expect(p.marks_per_correct, `${p.id}: ${p.total_marks}/${p.total_questions}`).toBeCloseTo(
        derived,
        3,
      );
    }
  });

  it("section question counts sum to the paper total", () => {
    for (const p of patterns) {
      const sum = p.sections.reduce((a, s) => a + s.questions, 0);
      expect(sum, `${p.id} sections`).toBe(p.total_questions);
    }
  });

  it("every section names real syllabus subjects and declares its split basis", () => {
    for (const p of patterns) {
      for (const section of p.sections) {
        expect(["official", "derived_from_syllabus"], `${p.id}/${section.name}`).toContain(
          section.split_basis,
        );
        expect(section.split_note.length, `${p.id}/${section.name} note`).toBeGreaterThan(5);
        expect(section.syllabus_subjects.length).toBeGreaterThan(0);
        for (const name of section.syllabus_subjects) {
          expect(
            findSyllabusSubject(p, name),
            `${p.id} names unknown syllabus subject '${name}'`,
          ).toBeDefined();
        }
      }
    }
  });

  it("every pattern points at a syllabus that exists", () => {
    const ids = getSyllabi().map((s) => s.id);
    for (const p of patterns) {
      for (const id of p.syllabus_ids) expect(ids, `${p.id}`).toContain(id);
    }
  });
});

describe("question bank integrity (honesty policy)", () => {
  it("every question matches the schema", () => {
    const ids = new Set<string>();
    for (const q of questions) {
      expect(ids.has(q.id), `duplicate id ${q.id}`).toBe(false);
      ids.add(q.id);
      expect(q.question.length, `${q.id} stem`).toBeGreaterThan(10);
      expect(q.options.length, `${q.id} options`).toBe(4);
      expect(new Set(q.options).size, `${q.id} duplicate options`).toBe(4);
      expect(q.correct_answer, `${q.id} answer index`).toBeGreaterThanOrEqual(0);
      expect(q.correct_answer, `${q.id} answer index`).toBeLessThan(q.options.length);
      expect(["easy", "medium", "hard"], `${q.id} difficulty`).toContain(q.difficulty);
      expect(q.explanation.length, `${q.id} explanation`).toBeGreaterThan(10);
    }
  });

  it("never passes off authored items as previous-year questions", () => {
    for (const q of questions) {
      expect(["authored", "pyq"], `${q.id} origin`).toContain(q.origin);
      if (q.origin === "authored") {
        expect(q.year, `${q.id} authored items carry no exam year`).toBeNull();
        expect(q.source, `${q.id} must say it is authored`).toMatch(/authored/i);
      } else {
        // A PYQ must be traceable: year plus a citation. This is what keeps the
        // PYQ practice mode honest rather than merely populated.
        expect(q.year, `${q.id} PYQ needs a year`).toBeGreaterThan(1950);
        expect(q.source.length, `${q.id} PYQ needs a citation`).toBeGreaterThan(10);
      }
    }
  });

  it("every question uses the controlled subject vocabulary", () => {
    for (const q of questions) {
      expect(Object.keys(TAG_LABELS), `${q.id} uses unknown subject '${q.subject}'`).toContain(
        q.subject,
      );
    }
  });

  it("PYQ mode draws only from genuine past papers", () => {
    const pyq = questionsForMode(questions, "pyq");
    expect(pyq.every((q) => q.origin === "pyq")).toBe(true);
    expect(questionsForMode(questions, "full").length).toBe(questions.length);
  });
});

// --------------------------------------------------------------------------
// Generator
// --------------------------------------------------------------------------

describe("apportion", () => {
  it("splits a total so the parts sum back exactly", () => {
    expect(apportion(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(apportion(10, [3, 7]).reduce((a, b) => a + b, 0)).toBe(10);
    expect(apportion(120, [11, 4, 5, 9, 8, 7, 4, 8]).reduce((a, b) => a + b, 0)).toBe(120);
  });

  it("gives larger weights larger shares", () => {
    const [small, large] = apportion(100, [1, 9]);
    expect(large).toBeGreaterThan(small);
    expect(small + large).toBe(100);
  });

  it("handles degenerate input without dividing by zero", () => {
    expect(apportion(10, [])).toEqual([]);
    expect(apportion(10, [0, 0])).toEqual([0, 0]);
  });
});

describe("seeded randomness", () => {
  it("the same seed reproduces the same shuffle", () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    expect(shuffle(items, makeRng(42))).toEqual(shuffle(items, makeRng(42)));
  });

  it("different seeds generally differ, and the input is never mutated", () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(shuffle(items, makeRng(1))).not.toEqual(shuffle(items, makeRng(999)));
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});

describe("resolveQuotas", () => {
  it("always asks for exactly the paper's question count", () => {
    for (const p of patterns) {
      const total = resolveQuotas(p).reduce((a, q) => a + q.requested, 0);
      expect(total, `${p.id}`).toBe(p.total_questions);
    }
  });

  it("keeps an officially published split intact", () => {
    const sscGd = getPatternById("ssc-gd")!;
    const quotas = resolveQuotas(sscGd);
    expect(quotas).toHaveLength(4);
    for (const q of quotas) expect(q.requested).toBe(20);
  });

  it("apportions an unpublished split across the section's syllabus subjects", () => {
    const ndaMaths = getPatternById("nda-maths")!;
    const quotas = resolveQuotas(ndaMaths);
    expect(quotas.length).toBe(8);
    expect(quotas.reduce((a, q) => a + q.requested, 0)).toBe(120);
    // Algebra carries the most topics in the official syllabus, so it must not
    // receive fewer questions than the smallest subject.
    const algebra = quotas.find((q) => q.syllabusSubject === "Algebra")!;
    const vectors = quotas.find((q) => q.syllabusSubject === "Vector Algebra")!;
    expect(algebra.requested).toBeGreaterThan(vectors.requested);
  });

  it("widens an umbrella GK subject but leaves a narrow subject alone", () => {
    expect(tagsForPaperSubject("General Knowledge")).toContain("history");
    expect(tagsForPaperSubject("Part B §A — Physics")).toEqual(["physics"]);
    // Current events must not be filled from static GK — the bank has no
    // current-affairs items and the shortfall should be reported, not hidden.
    expect(tagsForPaperSubject("Part B §F — Current Events")).not.toContain("history");
  });
});

describe("topic affinity", () => {
  it("scores a topic against the syllabus subject it belongs to", () => {
    expect(topicAffinity("Trigonometry — Ratios", "Trigonometry")).toBeGreaterThan(0);
    expect(topicAffinity("Trigonometry — Ratios", "Algebra")).toBe(0);
    expect(
      topicAffinity("Matrices and Determinants — Determinants", "Matrices and Determinants"),
    ).toBeGreaterThan(0);
  });

  it("prefers the more specific subject when two could match", () => {
    const specific = topicAffinity("Vector Algebra — Magnitude", "Vector Algebra");
    const generic = topicAffinity("Vector Algebra — Magnitude", "Algebra");
    expect(specific).toBeGreaterThan(generic);
  });

  it("ignores words too generic to identify a subject", () => {
    // Otherwise "General Knowledge" and "General Awareness" match everything.
    expect(significantWords("Part B §A — Physics")).toEqual(["physics"]);
    expect(topicAffinity("Biology — Cell", "General Knowledge")).toBe(0);
  });
});

describe("generatePaper", () => {
  const ndaMaths = getPatternById("nda-maths")!;

  it("files questions under a matching subject where the syllabus covers the bank", () => {
    // CDS Elementary Mathematics names Arithmetic, Algebra, Trigonometry,
    // Geometry, Mensuration and Statistics, which between them cover most of
    // the maths bank — so most of this paper should be filed on topic.
    const paper = generatePaper(getPatternById("cds-maths")!, { seed: 13 });
    const matched = paper.questions.filter(
      (q) => topicAffinity(q.topic, q.syllabusSubject) > 0,
    ).length;
    expect(matched / paper.questions.length).toBeGreaterThan(0.8);
  });

  it.each(["nda-maths", "cds-maths"])(
    "%s only spills a question into a non-matching slot when its own slots are full",
    (patternId) => {
      const pattern = getPatternById(patternId)!;
      const paper = generatePaper(pattern, { seed: 13 });
      const quotas = resolveQuotas(pattern);
      const servedPerSubject = new Map<string, number>();
      for (const q of paper.questions) {
        servedPerSubject.set(q.syllabusSubject, (servedPerSubject.get(q.syllabusSubject) ?? 0) + 1);
      }

      for (const q of paper.questions) {
        if (topicAffinity(q.topic, q.syllabusSubject) > 0) continue;
        // Every better-matching quota must have been at capacity, otherwise
        // the generator simply put the question in the wrong place.
        for (const quota of quotas) {
          if (!quota.tags.includes(q.subject)) continue;
          if (topicAffinity(q.topic, quota.syllabusSubject) === 0) continue;
          expect(
            servedPerSubject.get(quota.syllabusSubject) ?? 0,
            `${q.topic} landed in '${q.syllabusSubject}' while '${quota.syllabusSubject}' had room`,
          ).toBe(quota.requested);
        }
      }
    },
  );

  it("is deterministic for a given seed", () => {
    const a = generatePaper(ndaMaths, { seed: 7 });
    const b = generatePaper(ndaMaths, { seed: 7 });
    expect(a.questions.map((q) => q.id)).toEqual(b.questions.map((q) => q.id));
  });

  it("never repeats a question within a paper", () => {
    for (const p of patterns) {
      const paper = generatePaper(p, { seed: 3 });
      const ids = paper.questions.map((q) => q.id);
      expect(new Set(ids).size, `${p.id} repeated a question`).toBe(ids.length);
    }
  });

  it("groups questions by section in the paper's own order", () => {
    const gat = generatePaper(getPatternById("nda-gat")!, { seed: 11 });
    const sections = paperSections(gat);
    expect(sections.map((s) => s.name)).toEqual(["Part A — English", "Part B — General Knowledge"]);
    // A section must appear once, not scattered through the paper.
    expect(new Set(sections.map((s) => s.name)).size).toBe(sections.length);
  });

  it("tags each question with the section and syllabus subject it was drawn for", () => {
    const paper = generatePaper(ndaMaths, { seed: 5 });
    for (const q of paper.questions) {
      expect(q.section).toBe("Mathematics");
      expect(q.syllabusSubject.length).toBeGreaterThan(0);
    }
  });

  it("serves a short paper rather than padding with repeats, and says so", () => {
    const thinBank: Question[] = questions.filter((q) => q.subject === "maths").slice(0, 10);
    const paper = generatePaper(ndaMaths, { seed: 1, bank: thinBank });
    expect(paper.questions).toHaveLength(10);
    expect(paper.scaled).toBe(true);
    expect(paper.shortfalls.length).toBeGreaterThan(0);
    const requested = paper.shortfalls.reduce((a, s) => a + s.requested - s.filled, 0);
    expect(requested).toBe(ndaMaths.total_questions - 10);
  });

  it("scales the duration in proportion to a short paper", () => {
    const thinBank = questions.filter((q) => q.subject === "maths").slice(0, 60);
    const paper = generatePaper(ndaMaths, { seed: 1, bank: thinBank });
    // Half the questions of a 150-minute paper => about 75 minutes.
    expect(paper.durationMinutes).toBe(75);
  });

  it("keeps the official duration when the paper is full length", () => {
    const paper = generatePaper(ndaMaths, { seed: 2 });
    expect(paper.scaled).toBe(false);
    expect(paper.durationMinutes).toBe(150);
  });

  it("PYQ mode yields an empty paper while the bank holds no past papers", () => {
    const paper = generatePaper(ndaMaths, { seed: 4, mode: "pyq" });
    expect(paper.questions).toHaveLength(questionsForMode(questions, "pyq").length ? paper.questions.length : 0);
    expect(paper.questions.every((q) => q.origin === "pyq")).toBe(true);
  });
});

// --------------------------------------------------------------------------
// Deliverable check: a realistic full-length NDA / CDS paper.
// --------------------------------------------------------------------------

describe("deliverable: full-length papers generate at the official pattern", () => {
  it("NDA Paper I generates a full 120-question, 150-minute paper", () => {
    const paper = generatePaper(getPatternById("nda-maths")!, { seed: 21 });
    expect(paper.questions).toHaveLength(120);
    expect(paper.durationMinutes).toBe(150);
    expect(paper.scaled).toBe(false);
    expect(paper.shortfalls).toHaveLength(0);
  });

  it("CDS Elementary Mathematics generates a full 100-question, 120-minute paper", () => {
    const paper = generatePaper(getPatternById("cds-maths")!, { seed: 22 });
    expect(paper.questions).toHaveLength(100);
    expect(paper.durationMinutes).toBe(120);
    expect(paper.scaled).toBe(false);
  });

  it("CDS English generates a full 120-question paper", () => {
    const paper = generatePaper(getPatternById("cds-english")!, { seed: 23 });
    expect(paper.questions).toHaveLength(120);
    expect(paper.scaled).toBe(false);
  });
});

// --------------------------------------------------------------------------
// Scoring
// --------------------------------------------------------------------------

function makeQuestion(id: string, subject: string, topic: string, answer = 0): PaperQuestion {
  return {
    id,
    question: `Question ${id}`,
    options: ["a", "b", "c", "d"],
    correct_answer: answer,
    subject,
    topic,
    difficulty: "easy",
    year: null,
    origin: "authored",
    source: "authored",
    explanation: "because",
    section: "S",
    syllabusSubject: "Subject",
  };
}

describe("scoring with negative marking", () => {
  const ndaMaths = getPatternById("nda-maths")!;

  it("applies the pattern's own marking scheme", () => {
    const qs = [makeQuestion("a", "maths", "Algebra"), makeQuestion("b", "maths", "Algebra")];
    const answers: AnswerMap = { a: 0, b: 1 }; // one right, one wrong
    const score = scoreQuestions(qs, answers, ndaMaths);
    expect(score.correct).toBe(1);
    expect(score.wrong).toBe(1);
    expect(score.negativeMarks).toBe(0.83);
    expect(score.marks).toBe(2.5 - 0.83);
  });

  it("never penalises an unattempted question", () => {
    const qs = [makeQuestion("a", "maths", "Algebra"), makeQuestion("b", "maths", "Algebra")];
    const score = scoreQuestions(qs, { a: 0 }, ndaMaths);
    expect(score.unattempted).toBe(1);
    expect(score.negativeMarks).toBe(0);
    expect(score.marks).toBe(2.5);
  });

  it("can produce a negative total when wrong answers outweigh right ones", () => {
    const qs = Array.from({ length: 4 }, (_, i) => makeQuestion(`q${i}`, "maths", "Algebra"));
    const answers: AnswerMap = { q0: 1, q1: 1, q2: 1, q3: 1 }; // all wrong
    const afcat = getPatternById("afcat")!;
    const score = scoreQuestions(qs, answers, afcat);
    expect(score.marks).toBe(-4);
    expect(score.percent).toBeLessThan(0);
  });

  it("scores an AFCAT paper at 3 marks per correct and 1 per wrong", () => {
    const afcat = getPatternById("afcat")!;
    const qs = Array.from({ length: 10 }, (_, i) => makeQuestion(`q${i}`, "maths", "Algebra"));
    const answers: AnswerMap = {};
    for (let i = 0; i < 6; i++) answers[`q${i}`] = 0; // 6 correct
    for (let i = 6; i < 9; i++) answers[`q${i}`] = 1; // 3 wrong, 1 skipped
    const score = scoreQuestions(qs, answers, afcat);
    expect(score.marks).toBe(6 * 3 - 3 * 1);
    expect(score.maxMarks).toBe(30);
  });

  it("classifies each answer correctly", () => {
    const q = makeQuestion("a", "maths", "Algebra", 2);
    expect(outcomeOf(q, { a: 2 })).toBe("correct");
    expect(outcomeOf(q, { a: 0 })).toBe("wrong");
    expect(outcomeOf(q, {})).toBe("unattempted");
  });

  it("breaks the result down by subject and topic", () => {
    const qs = [
      makeQuestion("a", "maths", "Algebra"),
      makeQuestion("b", "maths", "Trigonometry"),
      makeQuestion("c", "english", "Synonyms"),
    ];
    const score = scoreQuestions(qs, { a: 0, b: 1, c: 0 }, ndaMaths);
    const maths = score.bySubject.find((s) => s.key === "maths")!;
    expect(maths.total).toBe(2);
    expect(maths.correct).toBe(1);
    expect(maths.label).toBe("Maths");
    expect(score.byTopic.map((t) => t.topic).sort()).toEqual(["Algebra", "Synonyms", "Trigonometry"]);
  });

  it("does not flag a topic as weak off a single attempt", () => {
    // Three questions served but only one attempted: accuracy is 0%, yet one
    // guess is not evidence of a weakness.
    const served = Array.from({ length: 3 }, (_, i) =>
      makeQuestion(`s${i}`, "maths", "Barely Attempted"),
    );
    const score = scoreQuestions(served, { s0: 1 }, getPatternById("nda-maths")!);
    expect(score.byTopic[0].total).toBe(3);
    expect(score.weakTopics).toEqual([]);
  });

  it("flags weak topics only when there are enough questions to judge", () => {
    const weak = Array.from({ length: MIN_TOPIC_SAMPLE }, (_, i) =>
      makeQuestion(`w${i}`, "maths", "Weak Topic"),
    );
    const thin = [makeQuestion("t0", "maths", "Thin Topic")];
    const answers: AnswerMap = { t0: 1 };
    for (const q of weak) answers[q.id] = 1; // every one wrong
    const score = scoreQuestions([...weak, ...thin], answers, ndaMaths);

    const topics = score.weakTopics.map((t) => t.topic);
    expect(topics).toContain("Weak Topic");
    expect(topics).not.toContain("Thin Topic");
  });

  it("scores a generated full-length paper end to end", () => {
    const pattern = getPatternById("cds-maths")!;
    const paper = generatePaper(pattern, { seed: 31 });
    // Answer every question correctly.
    const answers: AnswerMap = {};
    for (const q of paper.questions) answers[q.id] = q.correct_answer;
    const score = scoreQuestions(paper.questions, answers, pattern);
    expect(score.correct).toBe(100);
    expect(score.wrong).toBe(0);
    expect(score.marks).toBe(100);
    expect(score.percent).toBe(100);
  });
});

// --------------------------------------------------------------------------
// Attempt history
// --------------------------------------------------------------------------

function makeAttempt(id: string, percent: number, submittedAt: string): Attempt {
  return {
    id,
    patternId: "nda-maths",
    mode: "full",
    seed: 1,
    submittedAt,
    durationMinutes: 150,
    timeSpentSeconds: 100,
    autoSubmitted: false,
    answers: {},
    questionIds: [],
    score: {
      correct: 0,
      wrong: 0,
      unattempted: 0,
      total: 0,
      marks: 0,
      negativeMarks: 0,
      maxMarks: 0,
      percent,
      bySubject: [],
      byTopic: [
        { topic: "Algebra", subject: "maths", correct: 1, wrong: 3, unattempted: 0, total: 4, accuracy: 25 },
      ],
      weakTopics: [],
    },
  };
}

describe("attempt history", () => {
  it("summarises best and latest attempts", () => {
    const attempts = [
      makeAttempt("1", 40, "2026-08-01T10:00:00.000Z"),
      makeAttempt("2", 70, "2026-08-05T10:00:00.000Z"),
      makeAttempt("3", 55, "2026-08-10T10:00:00.000Z"),
    ];
    const summary = summarise(attempts);
    expect(summary.attempts).toBe(3);
    expect(summary.bestPercent).toBe(70);
    expect(summary.lastPercent).toBe(55);
    expect(summary.lastAttemptAt).toBe("2026-08-10T10:00:00.000Z");
  });

  it("reports an empty history without inventing numbers", () => {
    expect(summarise([])).toEqual({
      attempts: 0,
      bestPercent: null,
      lastPercent: null,
      lastAttemptAt: null,
    });
  });

  it("aggregates weak topics across attempts", () => {
    const weak = weakTopicsAcrossAttempts([
      makeAttempt("1", 40, "2026-08-01T10:00:00.000Z"),
      makeAttempt("2", 40, "2026-08-02T10:00:00.000Z"),
    ]);
    expect(weak[0].topic).toBe("Algebra");
    expect(weak[0].total).toBe(8);
    expect(weak[0].accuracy).toBe(25);
  });

  it("keeps the clock running while a test is closed", () => {
    const startedAt = new Date("2026-08-01T10:00:00.000Z");
    const test = {
      patternId: "nda-maths",
      mode: "full" as const,
      seed: 1,
      questionIds: [],
      answers: {},
      markedForReview: [],
      startedAt: startedAt.toISOString(),
      durationMinutes: 10,
    };
    expect(remainingSeconds(test, new Date("2026-08-01T10:04:00.000Z"))).toBe(360);
    expect(remainingSeconds(test, new Date("2026-08-01T11:00:00.000Z"))).toBe(0);
  });
});

describe("bank coverage", () => {
  it("reports how many questions back each subject", () => {
    const coverage = bankCoverage(questions);
    expect(coverage.maths).toBeGreaterThan(0);
    expect(Object.keys(coverage).every((k) => k in TAG_LABELS)).toBe(true);
  });
});

describe("patterns lookup", () => {
  it("finds every paper belonging to a syllabus", () => {
    expect(getPatternsForSyllabus("cds").map((p: ExamPattern) => p.id)).toEqual([
      "cds-english",
      "cds-gk",
      "cds-maths",
    ]);
    // OTA candidates do not sit the mathematics paper.
    expect(getPatternsForSyllabus("cds-ota").map((p: ExamPattern) => p.id)).toEqual([
      "cds-english",
      "cds-gk",
    ]);
  });
});
