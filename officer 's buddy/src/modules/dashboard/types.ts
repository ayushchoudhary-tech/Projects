// Dashboard module (Loop 6) — the read model that pulls Loops 1–5 together.
// Nothing here computes new facts; it aggregates what the other modules already
// recorded, so a number on the dashboard can always be traced to a stage the
// candidate actually completed.

import type { Resource } from "@/modules/resources/types";
import type { EvidenceLevel } from "@/modules/ssb/types";

export interface SyllabusProgressRow {
  id: string;
  exam: string;
  done: number;
  total: number;
  percent: number;
}

/** One mock attempt, reduced to a point on the trend line. */
export interface TrendPoint {
  at: string;
  /** Short label for the axis — the paper, not the whole exam name. */
  label: string;
  patternId: string;
  percent: number;
  marks: number;
  maxMarks: number;
}

export interface SubjectAccuracyRow {
  key: string;
  label: string;
  correct: number;
  wrong: number;
  attempted: number;
  accuracy: number;
}

export interface WeakTopicRow {
  topic: string;
  subject: string;
  subjectLabel: string;
  correct: number;
  total: number;
  accuracy: number;
}

export interface OlqRadarPoint {
  olqId: string;
  name: string;
  evidence: EvidenceLevel;
  /** 0–3, purely a plotting value for the radar: none/thin/some/strong. */
  value: number;
}

export interface SsbSummaryRow {
  started: boolean;
  stagesDone: number;
  stagesTotal: number;
  percent: number;
  /** Only present once a conference has been held. */
  standing?: string;
  olq: OlqRadarPoint[];
  completedRuns: number;
}

export interface DashboardData {
  hasAnyData: boolean;
  syllabus: SyllabusProgressRow[];
  syllabusOverall: { done: number; total: number; percent: number };
  trend: TrendPoint[];
  attemptCount: number;
  bestPercent: number | null;
  subjectAccuracy: SubjectAccuracyRow[];
  weakTopics: WeakTopicRow[];
  ssb: SsbSummaryRow;
}

export interface WeakTopicRef {
  topic: string;
  accuracy: number;
  attempted: number;
}

/**
 * A weakness paired with what to do about it — Loop 3 resources.
 *
 * Grouped by SUBJECT rather than by topic: the library is tagged per subject,
 * so three weak maths topics would otherwise produce three cards listing the
 * same three maths resources.
 */
export interface Recommendation {
  subject: string;
  subjectLabel: string;
  /** The weak topics in this subject, worst first. */
  topics: WeakTopicRef[];
  /** Accuracy across those topics combined. */
  accuracy: number;
  attempted: number;
  /** Plain-language reason, shown to the candidate. */
  reason: string;
  resources: Resource[];
  /**
   * True when none of the matched resources carry a verified rating, so the
   * UI can say "listed alphabetically" instead of implying a ranking.
   */
  unrated: boolean;
}
