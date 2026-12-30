// Scoring — applies the real marking scheme of the paper's own pattern,
// including negative marking, and breaks the result down by subject and topic.
// The weak-topic output is the input the Loop-6 dashboard will read.

import { TAG_LABELS } from "@/modules/resources/data";
import type {
  AnswerMap,
  ExamPattern,
  GeneratedPaper,
  PaperQuestion,
  ScoreResult,
  SubjectScore,
  TopicScore,
} from "./types";

/** Below this many questions a topic's accuracy is too noisy to call a weakness. */
export const MIN_TOPIC_SAMPLE = 3;

/** At or below this accuracy a topic is flagged as weak. */
export const WEAK_ACCURACY_THRESHOLD = 60;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function accuracy(correct: number, attempted: number): number {
  return attempted === 0 ? 0 : Math.round((correct / attempted) * 100);
}

interface Tally {
  correct: number;
  wrong: number;
  unattempted: number;
  total: number;
}

function emptyTally(): Tally {
  return { correct: 0, wrong: 0, unattempted: 0, total: 0 };
}

function record(tally: Tally, outcome: "correct" | "wrong" | "unattempted"): void {
  tally[outcome] += 1;
  tally.total += 1;
}

/** Classifies one question against the submitted answers. */
export function outcomeOf(
  question: { id: string; correct_answer: number },
  answers: AnswerMap,
): "correct" | "wrong" | "unattempted" {
  const given = answers[question.id];
  if (given === undefined) return "unattempted";
  return given === question.correct_answer ? "correct" : "wrong";
}

/**
 * Scores a set of questions under a pattern's marking scheme.
 *
 * Marks are computed from the pattern, never assumed: `marks_per_correct` and
 * `negative_marks_per_wrong` both come from the sourced config. Unattempted
 * questions never attract a deduction, matching every scheme in the config.
 */
export function scoreQuestions(
  questions: PaperQuestion[],
  answers: AnswerMap,
  pattern: ExamPattern,
): ScoreResult {
  const subjects = new Map<string, Tally>();
  const topics = new Map<string, Tally & { subject: string; topic: string }>();

  let correct = 0;
  let wrong = 0;
  let unattempted = 0;

  for (const q of questions) {
    const outcome = outcomeOf(q, answers);
    if (outcome === "correct") correct += 1;
    else if (outcome === "wrong") wrong += 1;
    else unattempted += 1;

    const subjectTally = subjects.get(q.subject) ?? emptyTally();
    record(subjectTally, outcome);
    subjects.set(q.subject, subjectTally);

    const topicKey = `${q.subject}|${q.topic}`;
    const topicTally =
      topics.get(topicKey) ?? { ...emptyTally(), subject: q.subject, topic: q.topic };
    record(topicTally, outcome);
    topics.set(topicKey, topicTally);
  }

  const negativeMarks = round2(wrong * pattern.negative_marks_per_wrong);
  const marks = round2(correct * pattern.marks_per_correct - negativeMarks);
  const maxMarks = round2(questions.length * pattern.marks_per_correct);

  const bySubject: SubjectScore[] = [...subjects.entries()]
    .map(([key, t]) => ({
      key,
      label: TAG_LABELS[key] ?? key,
      correct: t.correct,
      wrong: t.wrong,
      unattempted: t.unattempted,
      total: t.total,
      marks: round2(t.correct * pattern.marks_per_correct - t.wrong * pattern.negative_marks_per_wrong),
      accuracy: accuracy(t.correct, t.correct + t.wrong),
    }))
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));

  const byTopic: TopicScore[] = [...topics.values()]
    .map((t) => ({
      topic: t.topic,
      subject: t.subject,
      correct: t.correct,
      wrong: t.wrong,
      unattempted: t.unattempted,
      total: t.total,
      accuracy: accuracy(t.correct, t.correct + t.wrong),
    }))
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total || a.topic.localeCompare(b.topic));

  // Only topics the candidate actually engaged with, and only where enough
  // were ATTEMPTED to mean something — accuracy is computed over attempts, so
  // gating on questions merely served would flag a topic off a single guess.
  const weakTopics = byTopic.filter(
    (t) => t.correct + t.wrong >= MIN_TOPIC_SAMPLE && t.accuracy <= WEAK_ACCURACY_THRESHOLD,
  );

  return {
    correct,
    wrong,
    unattempted,
    total: questions.length,
    marks,
    negativeMarks,
    maxMarks,
    percent: maxMarks === 0 ? 0 : round2((marks / maxMarks) * 100),
    bySubject,
    byTopic,
    weakTopics,
  };
}

export function scorePaper(
  paper: GeneratedPaper,
  answers: AnswerMap,
  pattern: ExamPattern,
): ScoreResult {
  return scoreQuestions(paper.questions, answers, pattern);
}
