// Access point for the sourced exam-pattern config, plus the staleness helper
// the UI uses to badge a pattern that is overdue for re-verification.

import patternsJson from "@/config/exam-patterns.json";
import { getSyllabusById } from "@/modules/syllabus/data";
import type { ExamSyllabus, SyllabusSubject } from "@/modules/syllabus/types";
import type { ExamPattern } from "./types";

export function getPatterns(): ExamPattern[] {
  return patternsJson.patterns as ExamPattern[];
}

export function getPatternById(id: string): ExamPattern | undefined {
  return getPatterns().find((p) => p.id === id);
}

/** Every paper that belongs to a given syllabus — powers the syllabus → mock-test link. */
export function getPatternsForSyllabus(syllabusId: string): ExamPattern[] {
  return getPatterns().filter((p) => p.syllabus_ids.includes(syllabusId));
}

/** Patterns grouped by exam name, in config order — the shape the list page renders. */
export function getPatternsByExam(): { exam: string; patterns: ExamPattern[] }[] {
  const groups: { exam: string; patterns: ExamPattern[] }[] = [];
  for (const pattern of getPatterns()) {
    const existing = groups.find((g) => g.exam === pattern.exam);
    if (existing) existing.patterns.push(pattern);
    else groups.push({ exam: pattern.exam, patterns: [pattern] });
  }
  return groups;
}

/**
 * Resolves a syllabus subject named by a pattern section. A pattern may apply
 * to several syllabi (the CDS English paper is taken by both IMA/INA/AFA and
 * OTA candidates), so the first syllabus that defines the subject wins.
 */
export function findSyllabusSubject(
  pattern: ExamPattern,
  subjectName: string,
): { syllabus: ExamSyllabus; subject: SyllabusSubject } | undefined {
  for (const syllabusId of pattern.syllabus_ids) {
    const syllabus = getSyllabusById(syllabusId);
    if (!syllabus) continue;
    for (const paper of syllabus.papers) {
      const subject = paper.subjects.find((s) => s.name === subjectName);
      if (subject) return { syllabus, subject };
    }
  }
  return undefined;
}
