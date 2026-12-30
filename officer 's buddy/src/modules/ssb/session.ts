// The SSB rehearsal session — one continuous run through screening, psychology,
// GTO reflection, interview and conference. Persisted per user in localStorage,
// the same Loop-1 stub strategy as auth, syllabus progress and mock attempts.
//
// A run is long (the real thing takes five days), so every stage writes back as
// it completes and the flow can be resumed days later.

import { STAGE_ORDER } from "./process";
import type { SsbSession, SsbStageId } from "./types";

const CURRENT_PREFIX = "ob_ssb_session_v1:";
const HISTORY_PREFIX = "ob_ssb_history_v1:";

function currentKey(email: string): string {
  return CURRENT_PREFIX + email.toLowerCase();
}

function historyKey(email: string): string {
  return HISTORY_PREFIX + email.toLowerCase();
}

export function newSession(id: string = `ssb-${Date.now()}`): SsbSession {
  const now = new Date().toISOString();
  return { id, startedAt: now, updatedAt: now, completed: [], piq: {} };
}

export function loadSession(email: string): SsbSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(currentKey(email));
    return raw ? (JSON.parse(raw) as SsbSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(email: string, session: SsbSession): SsbSession {
  const next = { ...session, updatedAt: new Date().toISOString() };
  window.localStorage.setItem(currentKey(email), JSON.stringify(next));
  return next;
}

export function clearSession(email: string): void {
  window.localStorage.removeItem(currentKey(email));
}

/** Marks a stage done without duplicating it, preserving completion order. */
export function markComplete(session: SsbSession, stage: SsbStageId): SsbSession {
  if (session.completed.includes(stage)) return session;
  return { ...session, completed: [...session.completed, stage] };
}

export function isComplete(session: SsbSession | null, stage: SsbStageId): boolean {
  return !!session?.completed.includes(stage);
}

/**
 * The stage the candidate should do next: the first in the real sequence they
 * have not finished. Returns undefined once the whole run is done.
 */
export function nextIncompleteStage(session: SsbSession | null): SsbStageId | undefined {
  if (!session) return "screening";
  return STAGE_ORDER.find((stage) => !session.completed.includes(stage));
}

export function sessionProgress(session: SsbSession | null): { done: number; total: number; percent: number } {
  const total = STAGE_ORDER.length;
  const done = session ? session.completed.length : 0;
  return { done, total, percent: Math.round((done / total) * 100) };
}

/** Finished runs, newest first, kept so a candidate can see improvement over time. */
export function loadHistory(email: string): SsbSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(historyKey(email));
    return raw ? (JSON.parse(raw) as SsbSession[]) : [];
  } catch {
    return [];
  }
}

/** Files the finished run into history and clears the current one. */
export function archiveSession(email: string, session: SsbSession): SsbSession[] {
  const history = [session, ...loadHistory(email)];
  window.localStorage.setItem(historyKey(email), JSON.stringify(history));
  clearSession(email);
  return history;
}
