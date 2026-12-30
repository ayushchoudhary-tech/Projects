// Mock personal interview (5d).
//
// Two engines behind one interface. The scripted engine derives questions from
// the candidate's own PIQ and always works offline; the model engine (server
// side only, see src/app/api/ssb-interview/route.ts) carries the same PIQ as
// context and can follow up on what the candidate actually said. The scripted
// engine is not a stub — it is the guaranteed floor, so the interview never
// dead-ends when there is no API key, no network, or an API error.
//
// This file stays free of any SDK import so it remains pure and testable.

import { personalisedQuestions } from "./piq";
import type { InterviewMessage, PiqAnswers } from "./types";

/** Opening question, the same one nearly every SSB interview starts from. */
export const OPENING_QUESTION =
  "Take me through your day today, from when you woke up until you sat down here.";

/**
 * Asked once the PIQ-derived questions run out. These are general but still
 * demand something specific from the candidate.
 */
export const CLOSING_QUESTIONS = [
  "What is the single biggest failure you have had, and what did you actually change afterwards?",
  "Who in your life would say you are not ready for this, and what would their reason be?",
  "If you are not recommended this time, what will you do in the next six months?",
  "Is there anything you wanted me to ask that I have not?",
];

export const MAX_QUESTIONS = 14;

/** Questions already put to the candidate, in order. */
export function askedQuestions(messages: InterviewMessage[]): string[] {
  return messages.filter((m) => m.role === "interviewer").map((m) => m.content);
}

export function answeredCount(messages: InterviewMessage[]): number {
  return messages.filter((m) => m.role === "candidate").length;
}

/**
 * The next question the scripted engine would ask: the opening first, then the
 * candidate's own PIQ hooks in PIQ order, then the closing questions. Returns
 * null when the interview has run its course.
 */
export function nextScriptedQuestion(
  piq: PiqAnswers,
  messages: InterviewMessage[],
): string | null {
  const asked = new Set(askedQuestions(messages));
  if (!asked.has(OPENING_QUESTION) && asked.size === 0) return OPENING_QUESTION;
  if (asked.size >= MAX_QUESTIONS) return null;

  for (const { question } of personalisedQuestions(piq)) {
    if (!asked.has(question)) return question;
  }
  for (const question of CLOSING_QUESTIONS) {
    if (!asked.has(question)) return question;
  }
  return null;
}

/** True once the interview has asked enough or run out of material. */
export function isInterviewFinished(piq: PiqAnswers, messages: InterviewMessage[]): boolean {
  return nextScriptedQuestion(piq, messages) === null;
}

/** The candidate's PIQ rendered for the model, so it can ask about what they wrote. */
export function piqBriefing(piq: PiqAnswers): string {
  const lines = Object.entries(piq)
    .filter(([, value]) => (value ?? "").trim().length > 0)
    .map(([key, value]) => `- ${key}: ${value.trim()}`);
  return lines.length > 0 ? lines.join("\n") : "(The candidate has not filled in their PIQ.)";
}

/**
 * System prompt for the model engine. The constraints matter as much as the
 * role: an interviewing officer probes, but this is a rehearsal, and the model
 * must not hand out a verdict it is in no position to give.
 */
export function buildSystemPrompt(piq: PiqAnswers): string {
  return `You are an Interviewing Officer conducting a practice Services Selection Board (SSB) personal interview with an Indian defence aspirant. This is a rehearsal inside a preparation app, not a real board.

The candidate's Personal Information Questionnaire:
${piqBriefing(piq)}

How to conduct it:
- Ask exactly ONE question per turn. Never number them or ask multi-part questions.
- Build questions from THIS candidate's PIQ above. A real interviewing officer asks about what the candidate wrote, not from a generic list.
- Follow up on what they just said. If an answer is vague, evasive or unsupported, press once for a concrete instance — politely and without sarcasm.
- Mix factual questions (their home district, their subject, their sport) with judgement questions (a decision they took, a conflict they handled).
- Keep your turn under 40 words. You are asking, not lecturing.
- Stay in role. Do not narrate what you are assessing, do not praise or grade the answer, and do not preface questions with commentary.

Hard limits:
- Never state or imply whether the candidate would be recommended, selected or rejected. You cannot know that, and saying so would mislead someone about a decision that real assessors make over five days.
- Never claim to be scoring them or to represent an actual selection board.
- If the candidate asks how they are doing, tell them plainly that this is practice, that feedback comes at the end of the rehearsal, and continue with the next question.`;
}

/** Trims history so a long interview cannot grow the request without bound. */
export function recentHistory(messages: InterviewMessage[], keep = 20): InterviewMessage[] {
  return messages.slice(-keep);
}
