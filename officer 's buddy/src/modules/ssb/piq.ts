// The Personal Information Questionnaire: field definitions, completeness, and
// the hook expansion that makes the mock interview personal.

import piqJson from "@/config/ssb-piq.json";
import type { PiqAnswers, PiqField, PiqSection } from "./types";

export function getPiqSections(): PiqSection[] {
  return piqJson.sections as PiqSection[];
}

export const PIQ_CONVENTION_NOTE: string = piqJson.convention_note;

export function getPiqFields(): PiqField[] {
  return getPiqSections().flatMap((s) => s.fields);
}

export function getPiqField(id: string): PiqField | undefined {
  return getPiqFields().find((f) => f.id === id);
}

export interface PiqCompleteness {
  filled: number;
  total: number;
  percent: number;
  missingRequired: PiqField[];
}

export function piqCompleteness(answers: PiqAnswers): PiqCompleteness {
  const fields = getPiqFields();
  const isFilled = (f: PiqField) => (answers[f.id] ?? "").trim().length > 0;
  const filled = fields.filter(isFilled).length;
  return {
    filled,
    total: fields.length,
    percent: fields.length === 0 ? 0 : Math.round((filled / fields.length) * 100),
    missingRequired: fields.filter((f) => f.required && !isFilled(f)),
  };
}

/** A PIQ is usable for the interview once the required fields are in. */
export function isPiqReadyForInterview(answers: PiqAnswers): boolean {
  return piqCompleteness(answers).missingRequired.length === 0;
}

/**
 * Substitutes {field_id} placeholders in a hook with the candidate's own words.
 * A hook whose field is empty is dropped rather than asked with a blank in it.
 */
export function expandHook(hook: string, answers: PiqAnswers): string | null {
  const placeholders = [...hook.matchAll(/\{([a-z0-9_]+)\}/g)].map((m) => m[1]);
  let out = hook;
  for (const id of placeholders) {
    const value = (answers[id] ?? "").trim();
    if (!value) return null;
    // Long free-text answers are trimmed so a question stays a question.
    const short = value.length > 90 ? `${value.slice(0, 87).trimEnd()}…` : value;
    out = out.replaceAll(`{${id}}`, short);
  }
  return out;
}

/**
 * Every interview question the candidate's own PIQ supports, in PIQ order.
 * This is the whole point of the personalisation: an interviewing officer asks
 * about what you wrote, not from a generic list.
 */
export function personalisedQuestions(answers: PiqAnswers): { fieldId: string; question: string }[] {
  const out: { fieldId: string; question: string }[] = [];
  for (const field of getPiqFields()) {
    if (!(answers[field.id] ?? "").trim()) continue;
    for (const hook of field.interview_hooks) {
      const question = expandHook(hook, answers);
      if (question) out.push({ fieldId: field.id, question });
    }
  }
  return out;
}
