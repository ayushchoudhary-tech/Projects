// Attempt history and crash-safe in-progress state, persisted in localStorage
// per user — the same Loop-1 stub strategy as auth and topic progress, and the
// same contract a backend will have to honour when it replaces this.

import type { Attempt, InProgressTest } from "./types";

const ATTEMPTS_PREFIX = "ob_mock_attempts_v1:";
const IN_PROGRESS_PREFIX = "ob_mock_inprogress_v1:";

function attemptsKey(email: string): string {
  return ATTEMPTS_PREFIX + email.toLowerCase();
}

function inProgressKey(email: string, patternId: string): string {
  return `${IN_PROGRESS_PREFIX}${email.toLowerCase()}:${patternId}`;
}

export function loadAttempts(email: string): Attempt[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(attemptsKey(email));
    return raw ? (JSON.parse(raw) as Attempt[]) : [];
  } catch {
    return [];
  }
}

/** Prepends the attempt so the history reads newest first. */
export function saveAttempt(email: string, attempt: Attempt): Attempt[] {
  const attempts = [attempt, ...loadAttempts(email)];
  window.localStorage.setItem(attemptsKey(email), JSON.stringify(attempts));
  return attempts;
}

export function attemptsForPattern(email: string, patternId: string): Attempt[] {
  return loadAttempts(email).filter((a) => a.patternId === patternId);
}

export function loadInProgress(email: string, patternId: string): InProgressTest | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(inProgressKey(email, patternId));
    return raw ? (JSON.parse(raw) as InProgressTest) : null;
  } catch {
    return null;
  }
}

export function saveInProgress(email: string, test: InProgressTest): void {
  window.localStorage.setItem(inProgressKey(email, test.patternId), JSON.stringify(test));
}

export function clearInProgress(email: string, patternId: string): void {
  window.localStorage.removeItem(inProgressKey(email, patternId));
}

/**
 * Seconds left on a resumed test. The deadline is derived from the stored
 * start time, so closing the tab does not stop the clock — the same way a real
 * timed paper behaves.
 */
export function remainingSeconds(test: InProgressTest, now: Date = new Date()): number {
  const elapsed = (now.getTime() - new Date(test.startedAt).getTime()) / 1000;
  return Math.max(0, Math.round(test.durationMinutes * 60 - elapsed));
}

export interface AttemptSummary {
  attempts: number;
  bestPercent: number | null;
  lastPercent: number | null;
  lastAttemptAt: string | null;
}

/** Headline numbers for the list page and, later, the Loop-6 dashboard. */
export function summarise(attempts: Attempt[]): AttemptSummary {
  if (attempts.length === 0) {
    return { attempts: 0, bestPercent: null, lastPercent: null, lastAttemptAt: null };
  }
  const sorted = [...attempts].sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
  );
  return {
    attempts: attempts.length,
    bestPercent: Math.max(...attempts.map((a) => a.score.percent)),
    lastPercent: sorted[0].score.percent,
    lastAttemptAt: sorted[0].submittedAt,
  };
}

/**
 * Weak topics across every attempt, worst first — aggregated rather than taken
 * from a single paper so one bad day does not dominate. Loop-6 dashboard input.
 */
export function weakTopicsAcrossAttempts(
  attempts: Attempt[],
  minQuestions = 3,
): { topic: string; subject: string; correct: number; total: number; accuracy: number }[] {
  const totals = new Map<string, { topic: string; subject: string; correct: number; attempted: number }>();

  for (const attempt of attempts) {
    for (const topic of attempt.score.byTopic) {
      const key = `${topic.subject}|${topic.topic}`;
      const entry = totals.get(key) ?? {
        topic: topic.topic,
        subject: topic.subject,
        correct: 0,
        attempted: 0,
      };
      entry.correct += topic.correct;
      entry.attempted += topic.correct + topic.wrong;
      totals.set(key, entry);
    }
  }

  return [...totals.values()]
    .filter((t) => t.attempted >= minQuestions)
    .map((t) => ({
      topic: t.topic,
      subject: t.subject,
      correct: t.correct,
      total: t.attempted,
      accuracy: Math.round((t.correct / t.attempted) * 100),
    }))
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total);
}
