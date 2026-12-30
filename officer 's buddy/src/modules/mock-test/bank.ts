// The question bank plus the subject-tag resolution the generator relies on.
// Pure and framework-free so it stays unit-testable and portable.

import questionsJson from "@/config/questions.json";
import { tagsForSyllabusSubject } from "@/modules/resources/data";
import type { Question, TestMode } from "./types";

export function getQuestions(): Question[] {
  return questionsJson.questions as Question[];
}

/**
 * The sub-areas an umbrella "general knowledge / general awareness" paper
 * actually draws on. UPSC and the IAF name one broad subject in the syllabus
 * but examine across all of these, so a GK quota must be allowed to pull from
 * them — otherwise a 120-question CDS GK paper could only ever be filled from
 * the handful of items tagged plain 'gk'.
 */
export const GK_UMBRELLA_TAGS = [
  "gk",
  "history",
  "geography",
  "physics",
  "chemistry",
  "general-science",
  "current-affairs",
];

/**
 * Subject tags that may fill a quota for one syllabus subject. Starts from the
 * Loop-3 mapping and widens only for umbrella GK subjects — a subject that
 * names a narrower area (Physics, History, Current Events) keeps its own tags,
 * so a shortfall there is reported honestly instead of being papered over with
 * questions from another area.
 */
export function tagsForPaperSubject(subjectName: string): string[] {
  const tags = tagsForSyllabusSubject(subjectName);
  const isCurrentEvents = /current/i.test(subjectName);
  const isUmbrellaGk =
    tags.includes("gk") &&
    !isCurrentEvents &&
    !tags.some((t) =>
      ["history", "geography", "physics", "chemistry", "general-science"].includes(t),
    );
  return isUmbrellaGk ? [...GK_UMBRELLA_TAGS] : tags;
}

/** Items eligible for a mode: PYQ practice draws only from genuine past papers. */
export function questionsForMode(questions: Question[], mode: TestMode): Question[] {
  return mode === "pyq" ? questions.filter((q) => q.origin === "pyq") : questions;
}

/**
 * Words too generic to signal that a question belongs to a syllabus subject.
 * "Part B §A — Physics" and "Elementary Mathematics" must reduce to {physics}
 * and {mathematics}, or every subject would match every question.
 */
const SUBJECT_STOPWORDS = new Set([
  "and",
  "the",
  "of",
  "in",
  "for",
  "etc",
  "part",
  "section",
  "test",
  "paper",
  "topics",
  "ability",
  "knowledge",
  "awareness",
  "general",
  "elementary",
  "choice",
  "medium",
  "hindi",
  "movement",
  "freedom",
]);

/** Significant lowercase words of a subject or topic name. */
export function significantWords(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !SUBJECT_STOPWORDS.has(w));
}

/**
 * How strongly a question's topic belongs to a syllabus subject — the count of
 * significant words they share. 0 means no evidence of a match.
 *
 * Without this, every maths question carries the single tag 'maths' and so is
 * equally eligible for the Algebra, Trigonometry and Calculus slots of an NDA
 * paper, which puts a trigonometry identity under an "Algebra" heading.
 */
export function topicAffinity(topic: string, subjectName: string): number {
  const subjectWords = new Set(significantWords(subjectName));
  if (subjectWords.size === 0) return 0;
  let score = 0;
  for (const word of new Set(significantWords(topic))) {
    if (subjectWords.has(word)) score += 1;
  }
  return score;
}

/** How many items back each subject tag — drives the coverage panel. */
export function bankCoverage(questions: Question[] = getQuestions()): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const q of questions) counts[q.subject] = (counts[q.subject] ?? 0) + 1;
  return counts;
}
