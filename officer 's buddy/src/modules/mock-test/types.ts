// Mock-test module (Loop 4) — data model for the written-test engine.
// Patterns come from src/config/exam-patterns.json (sourced, official hosts
// only); questions come from src/config/questions.json.

export type Difficulty = "easy" | "medium" | "hard";

/**
 * How an item entered the bank. 'authored' items are original practice
 * questions; 'pyq' is reserved for genuine previous-year questions, which
 * must also carry `year` and a citation in `source` (enforced by tests).
 */
export type QuestionOrigin = "authored" | "pyq";

export interface Question {
  id: string;
  question: string;
  /** Always four choices, in the order they are displayed. */
  options: string[];
  /** 0-based index into `options`. */
  correct_answer: number;
  /** Controlled topic tag — same vocabulary as TAG_LABELS in the resources module. */
  subject: string;
  topic: string;
  difficulty: Difficulty;
  /** Exam year for a PYQ; null for authored items. */
  year: number | null;
  origin: QuestionOrigin;
  source: string;
  explanation: string;
}

/**
 * 'official' = the conducting body publishes this question count.
 * 'derived_from_syllabus' = it does not, so the generator apportions the
 * section's questions across its syllabus subjects at run time.
 */
export type SplitBasis = "official" | "derived_from_syllabus";

export interface PatternSection {
  name: string;
  questions: number;
  marks: number;
  split_basis: SplitBasis;
  /** Subject names as they appear in syllabus.json for this exam. */
  syllabus_subjects: string[];
  split_note: string;
}

export interface ExamPattern {
  id: string;
  exam: string;
  paper_name: string;
  syllabus_ids: string[];
  source_url: string;
  source_section: string;
  last_verified: string;
  verification_note: string;
  total_questions: number;
  total_marks: number;
  duration_minutes: number;
  marks_per_correct: number;
  negative_marks_per_wrong: number;
  marks_derivation: string;
  marking_note: string;
  sectional_timing: boolean;
  sections: PatternSection[];
}

/** Full mock (whole bank) or PYQ-only practice. */
export type TestMode = "full" | "pyq";

/** One resolved slot of the blueprint, before questions are drawn into it. */
export interface Quota {
  section: string;
  syllabusSubject: string;
  /** Controlled subject tags that may fill this slot. */
  tags: string[];
  requested: number;
}

export interface PaperQuestion extends Question {
  section: string;
  syllabusSubject: string;
}

/** A slot the bank could not fill — surfaced in the UI, never hidden. */
export interface PaperShortfall {
  section: string;
  syllabusSubject: string;
  requested: number;
  filled: number;
}

export interface GeneratedPaper {
  patternId: string;
  mode: TestMode;
  /** Regenerating with this seed and an unchanged bank reproduces the paper. */
  seed: number;
  questions: PaperQuestion[];
  /** Official duration, scaled down proportionally when the paper is short. */
  durationMinutes: number;
  /** True when the bank could not fill the full blueprint. */
  scaled: boolean;
  shortfalls: PaperShortfall[];
  generatedAt: string;
}

/** questionId → chosen option index. Absent key = unattempted. */
export type AnswerMap = Record<string, number>;

export interface SubjectScore {
  key: string;
  label: string;
  correct: number;
  wrong: number;
  unattempted: number;
  total: number;
  marks: number;
  accuracy: number;
}

export interface TopicScore {
  topic: string;
  subject: string;
  correct: number;
  wrong: number;
  unattempted: number;
  total: number;
  accuracy: number;
}

export interface ScoreResult {
  correct: number;
  wrong: number;
  unattempted: number;
  total: number;
  /** Net marks after negative marking, rounded to 2 dp. */
  marks: number;
  /** Marks lost to wrong answers, as a positive number. */
  negativeMarks: number;
  maxMarks: number;
  percent: number;
  bySubject: SubjectScore[];
  byTopic: TopicScore[];
  /** Lowest-accuracy topics with enough questions to be meaningful (Loop-6 input). */
  weakTopics: TopicScore[];
}

export interface Attempt {
  id: string;
  patternId: string;
  mode: TestMode;
  seed: number;
  submittedAt: string;
  /** Paper length in minutes, as served. */
  durationMinutes: number;
  timeSpentSeconds: number;
  autoSubmitted: boolean;
  answers: AnswerMap;
  /** Ids in served order, so a review renders even if the bank later changes. */
  questionIds: string[];
  score: ScoreResult;
}

/** A test in progress, saved so a refresh or accidental close does not lose it. */
export interface InProgressTest {
  patternId: string;
  mode: TestMode;
  seed: number;
  questionIds: string[];
  answers: AnswerMap;
  markedForReview: string[];
  startedAt: string;
  durationMinutes: number;
  /** questionId → seconds spent, accumulated across sittings. */
  timePerQuestion?: Record<string, number>;
}
