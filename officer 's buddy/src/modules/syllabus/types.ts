// Syllabus module — structured subject → topic trees per exam family,
// sourced from official notification PDFs (see src/config/syllabus.json).

export interface SyllabusSubject {
  name: string;
  /** Published weightage, verbatim where the notification states one. */
  weightage?: string;
  topics: string[];
}

export interface SyllabusPaper {
  name: string;
  marks?: number;
  questions?: number;
  duration_minutes?: number;
  negative_marking?: string;
  /** Academic standard stated in the notification (e.g. "Matriculation level"). */
  standard?: string;
  subjects: SyllabusSubject[];
}

export interface ExamSyllabus {
  id: string;
  exam: string;
  /** Eligibility-rule ids (eligibility-rules.json) this syllabus applies to. */
  applies_to_rule_ids: string[];
  source_url: string;
  /** PDF page/section citation within the official notification. */
  source_section: string;
  last_verified: string;
  verification_note?: string;
  selection_note?: string;
  papers: SyllabusPaper[];
}

/** Per-user topic completion — persisted per email, consumed by the dashboard (Loop 6). */
export type TopicProgress = Record<string, true>;

export interface ProgressStats {
  done: number;
  total: number;
  percent: number;
}
