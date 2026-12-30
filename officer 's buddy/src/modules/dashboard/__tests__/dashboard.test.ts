import { describe, expect, it } from "vitest";
import { buildDashboard, EVIDENCE_MAX, latestConference, shortPaperLabel } from "../aggregate";
import {
  buildRecommendations,
  RECOMMEND_BELOW,
  resourcesForSubject,
} from "../recommend";
import type { DashboardInputs } from "../aggregate";
import { getResources } from "@/modules/resources/data";
import { getSyllabi, topicKey } from "@/modules/syllabus/data";
import type { Attempt, ScoreResult } from "@/modules/mock-test/types";
import type { TopicProgress } from "@/modules/syllabus/types";
import type { ConferenceSummary, SsbSession } from "@/modules/ssb/types";
import { newSession } from "@/modules/ssb/session";
import type { WeakTopicRow } from "../types";

const EMPTY: DashboardInputs = { progress: {}, attempts: [], ssbSession: null, ssbHistory: [] };

function score(partial: Partial<ScoreResult> = {}): ScoreResult {
  return {
    correct: 0,
    wrong: 0,
    unattempted: 0,
    total: 0,
    marks: 0,
    negativeMarks: 0,
    maxMarks: 0,
    percent: 0,
    bySubject: [],
    byTopic: [],
    weakTopics: [],
    ...partial,
  };
}

function attempt(id: string, submittedAt: string, s: ScoreResult, patternId = "nda-maths"): Attempt {
  return {
    id,
    patternId,
    mode: "full",
    seed: 1,
    submittedAt,
    durationMinutes: 150,
    timeSpentSeconds: 100,
    autoSubmitted: false,
    answers: {},
    questionIds: [],
    score: s,
  };
}

describe("empty dashboard", () => {
  it("reports no data rather than inventing zeros to display", () => {
    const data = buildDashboard(EMPTY);
    expect(data.hasAnyData).toBe(false);
    expect(data.trend).toEqual([]);
    expect(data.subjectAccuracy).toEqual([]);
    expect(data.weakTopics).toEqual([]);
    expect(data.bestPercent).toBeNull();
    expect(data.ssb.started).toBe(false);
    expect(data.syllabusOverall.percent).toBe(0);
  });
});

// --------------------------------------------------------------------------
// Deliverable check: the dashboard moves when the user does the work.
// --------------------------------------------------------------------------

describe("dashboard reflects real data changes", () => {
  it("syllabus percentage rises as topics are ticked", () => {
    const syllabus = getSyllabi()[0];
    const paper = syllabus.papers[0];
    const subject = paper.subjects[0];

    const before = buildDashboard(EMPTY).syllabusOverall;
    expect(before.done).toBe(0);

    const progress: TopicProgress = {};
    for (const topic of subject.topics.slice(0, 3)) {
      progress[topicKey(syllabus.id, paper.name, subject.name, topic)] = true;
    }

    const after = buildDashboard({ ...EMPTY, progress });
    expect(after.syllabusOverall.done).toBe(3);
    expect(after.syllabusOverall.percent).toBeGreaterThan(before.percent);
    expect(after.hasAnyData).toBe(true);

    const row = after.syllabus.find((r) => r.id === syllabus.id)!;
    expect(row.done).toBe(3);
  });

  it("a new attempt appends to the trend and updates the best score", () => {
    const one = buildDashboard({
      ...EMPTY,
      attempts: [attempt("a", "2026-08-01T10:00:00.000Z", score({ percent: 40 }))],
    });
    expect(one.trend).toHaveLength(1);
    expect(one.bestPercent).toBe(40);

    const two = buildDashboard({
      ...EMPTY,
      attempts: [
        attempt("a", "2026-08-01T10:00:00.000Z", score({ percent: 40 })),
        attempt("b", "2026-08-09T10:00:00.000Z", score({ percent: 61 })),
      ],
    });
    expect(two.trend).toHaveLength(2);
    expect(two.bestPercent).toBe(61);
    expect(two.attemptCount).toBe(2);
  });

  it("orders the trend oldest first so the line reads left to right", () => {
    const data = buildDashboard({
      ...EMPTY,
      attempts: [
        attempt("late", "2026-08-20T10:00:00.000Z", score({ percent: 70 })),
        attempt("early", "2026-08-01T10:00:00.000Z", score({ percent: 30 })),
      ],
    });
    expect(data.trend.map((p) => p.percent)).toEqual([30, 70]);
  });

  it("SSB progress rises as stages complete", () => {
    const session: SsbSession = { ...newSession("s"), completed: ["screening", "psychology"] };
    const data = buildDashboard({ ...EMPTY, ssbSession: session });
    expect(data.ssb.stagesDone).toBe(2);
    expect(data.ssb.percent).toBe(40);
    expect(data.ssb.started).toBe(true);
  });
});

describe("subject accuracy", () => {
  const attempts = [
    attempt(
      "a",
      "2026-08-01T10:00:00.000Z",
      score({
        bySubject: [
          { key: "maths", label: "Maths", correct: 6, wrong: 4, unattempted: 0, total: 10, marks: 0, accuracy: 60 },
          { key: "english", label: "English", correct: 9, wrong: 1, unattempted: 0, total: 10, marks: 0, accuracy: 90 },
        ],
      }),
    ),
    attempt(
      "b",
      "2026-08-05T10:00:00.000Z",
      score({
        bySubject: [
          { key: "maths", label: "Maths", correct: 2, wrong: 8, unattempted: 0, total: 10, marks: 0, accuracy: 20 },
        ],
      }),
    ),
  ];

  it("aggregates across every attempt, not just the last", () => {
    const data = buildDashboard({ ...EMPTY, attempts });
    const maths = data.subjectAccuracy.find((s) => s.key === "maths")!;
    expect(maths.correct).toBe(8);
    expect(maths.attempted).toBe(20);
    expect(maths.accuracy).toBe(40);
  });

  it("puts the weakest subject first, where it will be read", () => {
    const data = buildDashboard({ ...EMPTY, attempts });
    expect(data.subjectAccuracy[0].key).toBe("maths");
  });

  it("computes accuracy over attempted questions, never over questions served", () => {
    const data = buildDashboard({
      ...EMPTY,
      attempts: [
        attempt(
          "c",
          "2026-08-01T10:00:00.000Z",
          score({
            bySubject: [
              // 5 right, 5 wrong, 90 skipped: 50%, not 5%.
              { key: "maths", label: "Maths", correct: 5, wrong: 5, unattempted: 90, total: 100, marks: 0, accuracy: 50 },
            ],
          }),
        ),
      ],
    });
    expect(data.subjectAccuracy[0].accuracy).toBe(50);
  });
});

describe("OLQ radar data", () => {
  const conference: ConferenceSummary = {
    generatedAt: "2026-08-28T00:00:00.000Z",
    standing: "partial",
    standingReason: "r",
    stagesCompleted: ["screening"],
    stagesSkipped: [],
    observations: [
      { olqId: "initiative", olqName: "Initiative", factorId: "f", factorName: "F", evidence: "strong", sources: [], comment: "c" },
      { olqId: "courage", olqName: "Courage", factorId: "f", factorName: "F", evidence: "thin", sources: [], comment: "c" },
      { olqId: "stamina", olqName: "Stamina", factorId: "f", factorName: "F", evidence: "none", sources: [], comment: "c" },
    ],
    strengths: [],
    toWorkOn: [],
    disclaimer: "d",
  };

  it("maps evidence levels onto plottable values within the radar's range", () => {
    const session: SsbSession = { ...newSession("s"), completed: ["screening"], conference };
    const data = buildDashboard({ ...EMPTY, ssbSession: session });
    expect(data.ssb.olq.map((o) => o.value)).toEqual([3, 1, 0]);
    for (const point of data.ssb.olq) {
      expect(point.value).toBeGreaterThanOrEqual(0);
      expect(point.value).toBeLessThanOrEqual(EVIDENCE_MAX);
    }
  });

  it("falls back to the most recent filed rehearsal when the current run has no conference", () => {
    const archived: SsbSession = { ...newSession("old"), conference };
    expect(latestConference(null, [archived])).toBe(conference);
    expect(latestConference(newSession("fresh"), [])).toBeUndefined();
  });

  it("prefers the current run's conference over an older one", () => {
    const current: SsbSession = { ...newSession("cur"), conference };
    const older: SsbSession = {
      ...newSession("old"),
      conference: { ...conference, standing: "minimal" },
    };
    expect(latestConference(current, [older])!.standing).toBe("partial");
  });
});

describe("paper labels", () => {
  it("shortens a paper name for a narrow axis", () => {
    expect(shortPaperLabel("nda-maths")).toBe("Paper I");
    expect(shortPaperLabel("afcat")).toBe("AFCAT Online Test");
  });

  it("falls back to the id for an unknown pattern", () => {
    expect(shortPaperLabel("does-not-exist")).toBe("does-not-exist");
  });
});

// --------------------------------------------------------------------------
// Recommendation engine
// --------------------------------------------------------------------------

function weak(subject: string, topic: string, accuracy: number, total = 6): WeakTopicRow {
  return {
    topic,
    subject,
    subjectLabel: subject,
    correct: Math.round((accuracy / 100) * total),
    total,
    accuracy,
  };
}

describe("recommendations", () => {
  it("recommends against a real weakness and links to matching resources", () => {
    const recs = buildRecommendations([weak("maths", "Trigonometry — Ratios", 25, 8)]);
    expect(recs).toHaveLength(1);
    expect(recs[0].topics.map((t) => t.topic)).toEqual(["Trigonometry — Ratios"]);
    expect(recs[0].resources.length).toBeGreaterThan(0);
    for (const r of recs[0].resources) {
      expect(r.subject_tags).toContain("maths");
    }
    expect(recs[0].reason).toContain("25%");
  });

  it("groups weak topics by subject instead of repeating the same resource list", () => {
    const recs = buildRecommendations([
      weak("maths", "Trigonometry", 30, 10),
      weak("maths", "Mensuration", 40, 10),
      weak("english", "Idioms", 20, 10),
    ]);
    // Two subjects, not three cards.
    expect(recs).toHaveLength(2);
    const maths = recs.find((r) => r.subject === "maths")!;
    expect(maths.topics.map((t) => t.topic)).toEqual(["Trigonometry", "Mensuration"]);
    // Combined accuracy across both maths topics: 3 + 4 correct of 20 attempted.
    expect(maths.attempted).toBe(20);
    expect(maths.accuracy).toBe(35);
    expect(maths.reason).toContain("Trigonometry and Mensuration");
  });

  it("puts the weakest subject first", () => {
    const recs = buildRecommendations([
      weak("maths", "Trigonometry", 45, 10),
      weak("english", "Idioms", 15, 10),
    ]);
    expect(recs[0].subject).toBe("english");
  });

  it("lists a subject's weak topics worst first", () => {
    const recs = buildRecommendations([
      weak("maths", "Better", 50, 10),
      weak("maths", "Worse", 10, 10),
    ]);
    expect(recs[0].topics.map((t) => t.topic)).toEqual(["Worse", "Better"]);
  });

  it("says nothing about a subject the candidate is fine at", () => {
    expect(buildRecommendations([weak("maths", "Algebra", 85)])).toEqual([]);
    expect(buildRecommendations([weak("maths", "Algebra", RECOMMEND_BELOW)])).toEqual([]);
  });

  it("prefers free resources over paid ones", () => {
    const recs = buildRecommendations([weak("maths", "Trigonometry", 20)]);
    const free = recs[0].resources.filter((r) => r.cost === "free");
    // Free entries must fill the list first when enough of them exist.
    const availableFree = getResources().filter(
      (r) => r.subject_tags.includes("maths") && r.cost === "free",
    );
    expect(free.length).toBe(Math.min(availableFree.length, recs[0].resources.length));
  });

  it("never claims a ranking the library cannot support", () => {
    const recs = buildRecommendations([weak("maths", "Trigonometry", 20)]);
    if (recs[0].unrated) {
      expect(recs[0].reason).toMatch(/not ranked|alphabetically/i);
      expect(recs[0].resources.every((r) => r.rating === null)).toBe(true);
    } else {
      expect(recs[0].resources.some((r) => r.rating !== null)).toBe(true);
    }
  });

  it("handles a subject with no resources without breaking", () => {
    const recs = buildRecommendations([weak("engineering", "Thermodynamics", 10)], 3, []);
    expect(recs[0].resources).toEqual([]);
    expect(recs[0].reason).toMatch(/nothing tagged/i);
  });

  it("caps how many subjects it puts in front of the candidate", () => {
    const many = ["maths", "english", "history", "geography", "physics", "chemistry"].map((s) =>
      weak(s, `${s} topic`, 10),
    );
    expect(buildRecommendations(many).length).toBeLessThanOrEqual(3);
  });

  it("returns at most the requested number of resources per weakness", () => {
    expect(resourcesForSubject("maths", 2).length).toBeLessThanOrEqual(2);
  });
});
