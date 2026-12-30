// Access point for the syllabus config plus pure helpers (topic keys,
// progress stats). Keeping these pure makes them unit-testable and reusable
// by the Loop-6 dashboard.

import syllabusJson from "@/config/syllabus.json";
import type {
  ExamSyllabus,
  ProgressStats,
  SyllabusSubject,
  TopicProgress,
} from "./types";

export function getSyllabi(): ExamSyllabus[] {
  return syllabusJson.syllabi as ExamSyllabus[];
}

export function getSyllabusById(id: string): ExamSyllabus | undefined {
  return getSyllabi().find((s) => s.id === id);
}

/** All syllabi that apply to a given eligibility-rule id (AFCAT tech has two: AFCAT + EKT). */
export function getSyllabiForRule(ruleId: string): ExamSyllabus[] {
  return getSyllabi().filter((s) => s.applies_to_rule_ids.includes(ruleId));
}

/**
 * Stable key for one topic. Built from names, not indices, so reordering
 * topics in the config never corrupts saved progress; editing a topic's text
 * resets that topic only.
 */
export function topicKey(
  syllabusId: string,
  paperName: string,
  subjectName: string,
  topic: string,
): string {
  return `${syllabusId}|${paperName}|${subjectName}|${topic}`;
}

export function subjectStats(
  syllabusId: string,
  paperName: string,
  subject: SyllabusSubject,
  progress: TopicProgress,
): ProgressStats {
  const total = subject.topics.length;
  const done = subject.topics.filter(
    (t) => progress[topicKey(syllabusId, paperName, subject.name, t)],
  ).length;
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

export function syllabusStats(
  syllabus: ExamSyllabus,
  progress: TopicProgress,
): ProgressStats {
  let done = 0;
  let total = 0;
  for (const paper of syllabus.papers) {
    for (const subject of paper.subjects) {
      const s = subjectStats(syllabus.id, paper.name, subject, progress);
      done += s.done;
      total += s.total;
    }
  }
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

/** Days since last verification — drives the fresh/stale badge. */
export function daysSinceVerified(syllabus: { last_verified: string }, today: Date = new Date()): number {
  const [y, m, d] = syllabus.last_verified.split("-").map(Number);
  const verified = Date.UTC(y, m - 1, d);
  const now = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.max(0, Math.round((now - verified) / 86_400_000));
}

/** Entries older than this need manual re-verification (notifications are yearly/half-yearly). */
export const STALE_AFTER_DAYS = 180;
