// SSB mock module (Loop 5) — data model.
//
// A guiding constraint runs through these types: an app cannot assess a
// candidate the way a board does. Everything produced here is rehearsal
// evidence and developmental feedback, never a selection outcome.

/** 'official' = stated on an official recruiting host. 'convention' = widely-reported practice the Services do not publish. */
export type Provenance = "official" | "convention";

export interface StageTiming {
  provenance: Provenance;
  convention_note?: string;
  items?: number;
  total_seconds?: number;
  per_item_seconds?: number | null;
  view_seconds?: number;
  write_seconds?: number;
  narration_seconds?: number;
  discussion_seconds?: number;
  plates?: number;
  blank_plate?: boolean;
  words?: number;
  situations?: number;
  prompts?: number;
}

export interface SsbTest {
  id: string;
  name: string;
  stage: string;
  name_provenance: Provenance;
  source_url?: string;
  source_quote?: string;
  last_verified?: string;
  description: string;
  timing: StageTiming;
}

export interface SsbStage {
  id: SsbStageId;
  name: string;
  day: string;
  provenance: Provenance;
  source_url?: string;
  source_quote?: string;
  last_verified?: string;
  description: string;
  tests: string[];
}

export type SsbStageId = "screening" | "psychology" | "gto" | "interview" | "conference";

export interface GtoTask {
  id: string;
  name: string;
  kind: "discussion" | "planning" | "obstacle" | "speaking";
  /** True where the real task is physical and therefore cannot be simulated here. */
  physical: boolean;
  description: string;
  prepare: string;
  reflection_prompts: string[];
}

export interface Olq {
  id: string;
  name: string;
  description: string;
}

export interface OlqFactor {
  id: string;
  name: string;
  qualities: Olq[];
}

// ---------------------------------------------------------------- stimulus --

export interface TatPlate {
  id: string;
  scene: string;
  alt: string;
  blank: boolean;
}

export interface SelfDescriptionPrompt {
  id: string;
  prompt: string;
  guidance: string;
}

// ------------------------------------------------------------------- PIQ ---

export type PiqFieldType = "text" | "textarea" | "date" | "select";

export interface PiqField {
  id: string;
  label: string;
  type: PiqFieldType;
  required: boolean;
  options?: string[];
  /** Question stems the mock interviewer builds from this answer; {field_id} is substituted. */
  interview_hooks: string[];
}

export interface PiqSection {
  id: string;
  name: string;
  fields: PiqField[];
}

/** fieldId → the candidate's answer. */
export type PiqAnswers = Record<string, string>;

// --------------------------------------------------------------- responses --

export interface OirResponse {
  questionId: string;
  chosen: number | null;
}

export interface OirResult {
  questionIds: string[];
  responses: OirResponse[];
  correct: number;
  attempted: number;
  total: number;
  timeUp: boolean;
  seconds: number;
}

export interface PpdtResult {
  plateId: string;
  /** What the candidate saw in the picture, before the story. */
  perception: string;
  story: string;
  /** Narration is spoken in the real test; here the candidate self-reports. */
  narrationDone: boolean;
  narrationNotes: string;
  discussionNotes: string;
  timeUp: boolean;
}

export interface TatStory {
  plateId: string;
  story: string;
  timeUp: boolean;
  seconds: number;
}

export interface WatResponse {
  word: string;
  response: string;
  timeUp: boolean;
}

export interface SrtResponse {
  index: number;
  situation: string;
  response: string;
}

export interface SelfDescriptionResponse {
  promptId: string;
  response: string;
}

export interface PsychologyResult {
  tat: TatStory[];
  wat: WatResponse[];
  srt: SrtResponse[];
  selfDescription: SelfDescriptionResponse[];
}

export interface GtoReflection {
  taskId: string;
  /** Free planning notes, used for the planning-type tasks. */
  plan: string;
  answers: { prompt: string; answer: string }[];
}

export interface InterviewMessage {
  role: "interviewer" | "candidate";
  content: string;
  at: string;
}

export interface InterviewResult {
  messages: InterviewMessage[];
  /** Whether questions came from the model or the built-in PIQ-derived engine. */
  source: "model" | "scripted";
  finished: boolean;
}

// -------------------------------------------------------------- assessment --

/** How much rehearsal evidence a quality has, never how good the candidate is. */
export type EvidenceLevel = "strong" | "some" | "thin" | "none";

export interface OlqObservation {
  olqId: string;
  olqName: string;
  factorId: string;
  factorName: string;
  evidence: EvidenceLevel;
  /** Which stages contributed anything to this quality. */
  sources: string[];
  /** Plain-language, developmental. Never a verdict. */
  comment: string;
}

/**
 * Deliberately NOT a recommendation. The bands describe how complete and
 * consistent the rehearsal was, which is the only thing this app can observe.
 */
export type PracticeStanding = "thorough" | "partial" | "minimal";

export interface ConferenceSummary {
  generatedAt: string;
  standing: PracticeStanding;
  standingReason: string;
  stagesCompleted: SsbStageId[];
  stagesSkipped: SsbStageId[];
  observations: OlqObservation[];
  strengths: OlqObservation[];
  toWorkOn: OlqObservation[];
  /** Always present, always shown. */
  disclaimer: string;
}

// ---------------------------------------------------------------- session --

export interface SsbSession {
  id: string;
  startedAt: string;
  updatedAt: string;
  completed: SsbStageId[];
  piq: PiqAnswers;
  oir?: OirResult;
  ppdt?: PpdtResult;
  psychology?: PsychologyResult;
  gto?: GtoReflection[];
  interview?: InterviewResult;
  conference?: ConferenceSummary;
}
