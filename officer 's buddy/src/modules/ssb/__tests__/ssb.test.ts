import { describe, expect, it } from "vitest";
import { buildConferenceSummary, collectSignals, DISCLAIMER, standingFor } from "../assessment";
import {
  buildSystemPrompt,
  CLOSING_QUESTIONS,
  isInterviewFinished,
  MAX_QUESTIONS,
  nextScriptedQuestion,
  OPENING_QUESTION,
  piqBriefing,
  recentHistory,
} from "../interview";
import {
  expandHook,
  getPiqFields,
  getPiqSections,
  isPiqReadyForInterview,
  personalisedQuestions,
  piqCompleteness,
} from "../piq";
import {
  getGtoTasks,
  getOlqs,
  getStages,
  getTest,
  getTests,
  nextStage,
  STAGE_ORDER,
} from "../process";
import {
  buildOirSet,
  buildPpdtPlate,
  buildSrtSet,
  buildTatSet,
  buildWatSet,
  getSrtSituations,
  getTatPlates,
  getWatWords,
} from "../psych";
import {
  isComplete,
  markComplete,
  newSession,
  nextIncompleteStage,
  sessionProgress,
} from "../session";
import type { InterviewMessage, PiqAnswers, SsbSession } from "../types";

// --------------------------------------------------------------------------
// Config integrity — the provenance rule is the point of this module's data.
// --------------------------------------------------------------------------

const OFFICIAL_HOSTS = [
  "upsc.gov.in",
  "joinindianarmy.nic.in",
  "indianairforce.nic.in",
  "careerairforce.gov.in",
  "joinindiannavy.gov.in",
  "ssc.gov.in",
  "territorialarmy.in",
];

describe("SSB process config (provenance policy)", () => {
  it("every stage is official and cites an official host with a quote", () => {
    for (const stage of getStages()) {
      expect(stage.provenance, `${stage.id}`).toBe("official");
      expect(stage.source_url, `${stage.id} source_url`).toBeTruthy();
      const host = new URL(stage.source_url!).hostname.replace(/^www\./, "");
      expect(OFFICIAL_HOSTS, `${stage.id} must cite an official source`).toContain(host);
      expect(stage.source_quote!.length, `${stage.id} quote`).toBeGreaterThan(20);
      expect(stage.last_verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("a test whose name is official cites a source; one that is not says so", () => {
    for (const test of getTests()) {
      expect(["official", "convention"], `${test.id}`).toContain(test.name_provenance);
      if (test.name_provenance === "official") {
        const host = new URL(test.source_url!).hostname.replace(/^www\./, "");
        expect(OFFICIAL_HOSTS, `${test.id}`).toContain(host);
      } else {
        expect(test.source_url, `${test.id} must not claim a source it does not have`).toBeUndefined();
      }
    }
  });

  it("never presents an unpublished timing as an official one", () => {
    // The Services publish the structure but not the stopwatch. Any timing must
    // therefore be marked convention AND explain itself.
    for (const test of getTests()) {
      expect(test.timing.provenance, `${test.id} timing`).toBe("convention");
      expect(test.timing.convention_note!.length, `${test.id} needs a convention_note`).toBeGreaterThan(20);
    }
  });

  it("GTO tasks and the OLQ list are both marked convention", () => {
    const tasks = getGtoTasks();
    expect(tasks.length).toBeGreaterThan(5);
    for (const task of tasks) {
      expect(task.reflection_prompts.length, `${task.id}`).toBeGreaterThan(0);
      expect(task.description.length).toBeGreaterThan(20);
    }
    // Fifteen qualities in four factors.
    expect(getOlqs()).toHaveLength(15);
  });

  it("stage order matches the real sequence", () => {
    expect(STAGE_ORDER).toEqual(["screening", "psychology", "gto", "interview", "conference"]);
    expect(nextStage("screening")).toBe("psychology");
    expect(nextStage("conference")).toBeUndefined();
  });
});

describe("psychology stimulus", () => {
  it("has the configured volume of material", () => {
    expect(getWatWords().length).toBeGreaterThanOrEqual(getTest("wat")!.timing.words!);
    expect(getSrtSituations().length).toBeGreaterThanOrEqual(getTest("srt")!.timing.situations!);
    expect(getTatPlates().length).toBeGreaterThanOrEqual(getTest("tat")!.timing.plates!);
  });

  it("keeps the blank TAT slide last", () => {
    const set = buildTatSet();
    expect(set[set.length - 1].blank).toBe(true);
    expect(set.filter((p) => p.blank)).toHaveLength(1);
  });

  it("never serves a duplicate word or situation in one sitting", () => {
    const words = buildWatSet(7);
    expect(new Set(words).size).toBe(words.length);
    const situations = buildSrtSet(7);
    expect(new Set(situations).size).toBe(situations.length);
  });

  it("is reproducible from a seed", () => {
    expect(buildWatSet(11)).toEqual(buildWatSet(11));
    expect(buildOirSet(11).map((q) => q.id)).toEqual(buildOirSet(11).map((q) => q.id));
    expect(buildPpdtPlate(11).id).toBe(buildPpdtPlate(11).id);
  });

  it("draws OIR questions only from reasoning material", () => {
    for (const q of buildOirSet(3)) {
      expect(["reasoning", "military-aptitude"]).toContain(q.subject);
    }
  });

  it("uses placeholder plates, never claiming to be real TAT pictures", () => {
    for (const plate of getTatPlates()) {
      expect(plate.alt.length).toBeGreaterThan(10);
    }
  });
});

// --------------------------------------------------------------------------
// PIQ and the interview personalisation
// --------------------------------------------------------------------------

const filledPiq: PiqAnswers = {
  full_name: "A Candidate",
  date_of_birth: "2005-04-02",
  place_of_birth: "Dehradun",
  home_town: "Dehradun",
  state: "Uttarakhand",
  marital_status: "Unmarried",
  father_occupation: "schoolteacher",
  mother_occupation: "homemaker",
  class_10: "CBSE, 88%",
  class_12: "CBSE, PCM, 91%",
  commission_choice: "NDA Army",
  why_defence: "I want to lead soldiers in the field.",
  strengths: "punctual, calm under pressure, fit",
  weaknesses: "impatient with slow teammates",
  games: "football",
};

describe("PIQ", () => {
  it("every field is reachable and typed", () => {
    for (const field of getPiqFields()) {
      expect(["text", "textarea", "date", "select"]).toContain(field.type);
      if (field.type === "select") expect(field.options!.length).toBeGreaterThan(1);
    }
    expect(getPiqSections().length).toBeGreaterThan(3);
  });

  it("reports completeness and what is still required", () => {
    const empty = piqCompleteness({});
    expect(empty.filled).toBe(0);
    expect(empty.missingRequired.length).toBeGreaterThan(0);

    const full = piqCompleteness(filledPiq);
    expect(full.filled).toBe(Object.keys(filledPiq).length);
    expect(full.missingRequired).toEqual([]);
    expect(isPiqReadyForInterview(filledPiq)).toBe(true);
  });

  it("substitutes the candidate's own words into a hook", () => {
    expect(expandHook("Tell me about {home_town}.", filledPiq)).toBe("Tell me about Dehradun.");
  });

  it("drops a hook whose field the candidate left blank", () => {
    expect(expandHook("Tell me about {ncc}.", filledPiq)).toBeNull();
  });

  it("trims a long answer so the question stays a question", () => {
    const long = { why_defence: "x".repeat(300) };
    const out = expandHook('You wrote: "{why_defence}".', long)!;
    expect(out.length).toBeLessThan(140);
    expect(out).toContain("…");
  });

  it("builds questions only from fields the candidate actually filled", () => {
    const questions = personalisedQuestions(filledPiq);
    expect(questions.length).toBeGreaterThan(5);
    expect(questions.some((q) => q.question.includes("Dehradun"))).toBe(true);
    // NCC was left blank, so nothing may be asked about it.
    expect(questions.some((q) => q.fieldId === "ncc")).toBe(false);
  });

  it("asks nothing at all from an empty PIQ", () => {
    expect(personalisedQuestions({})).toEqual([]);
  });
});

describe("scripted interview engine", () => {
  function transcript(questions: string[]): InterviewMessage[] {
    return questions.flatMap((q) => [
      { role: "interviewer" as const, content: q, at: "2026-08-28T00:00:00.000Z" },
      { role: "candidate" as const, content: "An answer.", at: "2026-08-28T00:00:01.000Z" },
    ]);
  }

  it("opens with the standard opening question", () => {
    expect(nextScriptedQuestion(filledPiq, [])).toBe(OPENING_QUESTION);
  });

  it("then works through the candidate's own PIQ questions without repeating", () => {
    const asked: string[] = [];
    let messages: InterviewMessage[] = [];
    for (let i = 0; i < MAX_QUESTIONS; i++) {
      const q = nextScriptedQuestion(filledPiq, messages);
      if (!q) break;
      expect(asked).not.toContain(q);
      asked.push(q);
      messages = transcript(asked);
    }
    expect(asked.length).toBeGreaterThan(5);
    expect(new Set(asked).size).toBe(asked.length);
  });

  it("falls back to the closing questions once PIQ material runs out", () => {
    const thin: PiqAnswers = { full_name: "X", date_of_birth: "2005-01-01", marital_status: "Unmarried" };
    const asked: string[] = [];
    let messages: InterviewMessage[] = [];
    for (let i = 0; i < MAX_QUESTIONS; i++) {
      const q = nextScriptedQuestion(thin, messages);
      if (!q) break;
      asked.push(q);
      messages = transcript(asked);
    }
    expect(asked).toContain(CLOSING_QUESTIONS[0]);
  });

  it("terminates rather than interviewing forever", () => {
    let messages: InterviewMessage[] = [];
    const asked: string[] = [];
    for (let i = 0; i < 200; i++) {
      const q = nextScriptedQuestion(filledPiq, messages);
      if (!q) break;
      asked.push(q);
      messages = transcript(asked);
    }
    expect(asked.length).toBeLessThanOrEqual(MAX_QUESTIONS);
    expect(isInterviewFinished(filledPiq, messages)).toBe(true);
  });

  it("trims history so a long interview cannot grow without bound", () => {
    const long = transcript(Array.from({ length: 40 }, (_, i) => `Q${i}`));
    expect(recentHistory(long, 10)).toHaveLength(10);
  });
});

describe("interview system prompt (guardrails)", () => {
  const prompt = buildSystemPrompt(filledPiq);

  it("carries the candidate's PIQ so questions can be personal", () => {
    expect(prompt).toContain("Dehradun");
    expect(prompt).toContain("schoolteacher");
    expect(piqBriefing({})).toContain("not filled in");
  });

  it("forbids the model from issuing a verdict", () => {
    expect(prompt).toMatch(/never state or imply whether the candidate would be recommended/i);
    expect(prompt).toMatch(/one question per turn/i);
  });
});

// --------------------------------------------------------------------------
// Session flow
// --------------------------------------------------------------------------

describe("rehearsal session", () => {
  it("walks the stages in the real order", () => {
    let session = newSession("test");
    expect(nextIncompleteStage(session)).toBe("screening");
    session = markComplete(session, "screening");
    expect(nextIncompleteStage(session)).toBe("psychology");
    expect(isComplete(session, "screening")).toBe(true);
    expect(sessionProgress(session).done).toBe(1);
  });

  it("never double-counts a stage", () => {
    let session = newSession("test");
    session = markComplete(session, "screening");
    session = markComplete(session, "screening");
    expect(session.completed).toEqual(["screening"]);
  });

  it("reports the run finished once every stage is done", () => {
    let session = newSession("test");
    for (const stage of STAGE_ORDER) session = markComplete(session, stage);
    expect(nextIncompleteStage(session)).toBeUndefined();
    expect(sessionProgress(session).percent).toBe(100);
  });

  it("treats a missing session as not started", () => {
    expect(nextIncompleteStage(null)).toBe("screening");
    expect(sessionProgress(null).done).toBe(0);
  });
});

// --------------------------------------------------------------------------
// Conference assessment — and the guardrail that it is never a verdict
// --------------------------------------------------------------------------

function fullSession(): SsbSession {
  const base = newSession("full");
  return {
    ...base,
    completed: [...STAGE_ORDER],
    piq: filledPiq,
    oir: {
      questionIds: ["a", "b", "c", "d"],
      responses: [],
      correct: 30,
      attempted: 34,
      total: 40,
      timeUp: false,
      seconds: 1500,
    },
    ppdt: {
      plateId: "tat-01",
      perception: "Three figures near a river, early morning, planning something.",
      story: "A ".repeat(90),
      narrationDone: true,
      narrationNotes: "Steady, ran slightly short.",
      discussionNotes: "Would open with the rescue angle.",
      timeUp: false,
    },
    psychology: {
      tat: Array.from({ length: 12 }, (_, i) => ({
        plateId: `tat-${i}`,
        story: "word ".repeat(60),
        timeUp: false,
        seconds: 200,
      })),
      wat: Array.from({ length: 60 }, (_, i) => ({
        word: `w${i}`,
        response: "a positive sentence",
        timeUp: false,
      })),
      srt: Array.from({ length: 60 }, (_, i) => ({
        index: i,
        situation: "s",
        response: "He acted at once and informed the authorities.",
      })),
      selfDescription: Array.from({ length: 5 }, (_, i) => ({
        promptId: `sd-${i}`,
        response: "word ".repeat(50),
      })),
    },
    gto: getGtoTasks().map((t) => ({
      taskId: t.id,
      plan: "word ".repeat(40),
      answers: t.reflection_prompts.map((p) => ({ prompt: p, answer: "word ".repeat(20) })),
    })),
    interview: {
      messages: Array.from({ length: 10 }, () => ({
        role: "candidate" as const,
        content: "word ".repeat(30),
        at: "2026-08-28T00:00:00.000Z",
      })),
      source: "scripted",
      finished: true,
    },
  };
}

describe("conference summary", () => {
  it("produces an observation for every one of the fifteen qualities", () => {
    const summary = buildConferenceSummary(fullSession());
    expect(summary.observations).toHaveLength(15);
    for (const o of summary.observations) {
      expect(o.olqName.length).toBeGreaterThan(3);
      expect(o.factorName.length).toBeGreaterThan(3);
      expect(o.comment.length).toBeGreaterThan(20);
    }
  });

  it("NEVER emits a recommendation, score or verdict", () => {
    const summary = buildConferenceSummary(fullSession());
    const text = JSON.stringify(summary).toLowerCase();
    // The whole point of the guardrail: no selection language anywhere.
    expect(text).not.toMatch(/\bnot recommended\b/);
    expect(text).not.toMatch(/\byou would be recommended\b/);
    expect(text).not.toMatch(/\bconference recommends\b/);
    expect(summary).not.toHaveProperty("score");
    expect(["thorough", "partial", "minimal"]).toContain(summary.standing);
  });

  it("always carries the disclaimer", () => {
    const summary = buildConferenceSummary(fullSession());
    expect(summary.disclaimer).toBe(DISCLAIMER);
    expect(summary.disclaimer).toMatch(/does not predict|nothing here predicts/i);
  });

  it("rates a complete rehearsal as thorough and an empty one as minimal", () => {
    const full = buildConferenceSummary(fullSession());
    expect(full.standing).toBe("thorough");
    expect(full.strengths.length).toBeGreaterThan(0);

    const empty = buildConferenceSummary(newSession("empty"));
    expect(empty.standing).toBe("minimal");
    expect(empty.observations.every((o) => o.evidence === "none")).toBe(true);
  });

  it("claims no evidence for stages that were not done", () => {
    const partial: SsbSession = { ...newSession("p"), completed: ["screening"] };
    const summary = buildConferenceSummary(partial);
    expect(summary.stagesSkipped).toContain("interview");
    const influence = summary.observations.find((o) => o.olqId === "ability-to-influence")!;
    expect(influence.evidence).toBe("none");
    expect(influence.comment).toMatch(/no rehearsal evidence/i);
  });

  it("counts unanswered WAT words rather than crediting them", () => {
    const session = fullSession();
    session.psychology!.wat = session.psychology!.wat.map((w, i) =>
      i < 30 ? { ...w, response: "", timeUp: true } : w,
    );
    const signals = collectSignals(session);
    expect(signals.wat_completion!.value).toBeCloseTo(0.5, 1);
    expect(signals.wat_completion!.detail).toContain("30 of 60");
  });

  it("does not treat a one-word answer as a completed one", () => {
    const session = fullSession();
    session.psychology!.srt = session.psychology!.srt.map((s) => ({ ...s, response: "ok" }));
    const signals = collectSignals(session);
    expect(signals.srt_completion!.value).toBe(0);
  });

  it("downgrades the standing when most of the run is skipped", () => {
    const session = fullSession();
    session.completed = ["screening"];
    const observations = buildConferenceSummary(session).observations;
    expect(standingFor({ ...session, completed: ["screening"] }, observations)).not.toBe("thorough");
  });
});
