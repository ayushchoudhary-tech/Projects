// Access to the sourced SSB process config, plus the provenance helpers the UI
// uses to label anything the Services do not actually publish.

import processJson from "@/config/ssb-process.json";
import type { GtoTask, Olq, OlqFactor, SsbStage, SsbStageId, SsbTest } from "./types";

export function getStages(): SsbStage[] {
  return processJson.stages as SsbStage[];
}

export function getStage(id: SsbStageId): SsbStage | undefined {
  return getStages().find((s) => s.id === id);
}

export function getTests(): SsbTest[] {
  return processJson.tests as SsbTest[];
}

export function getTest(id: string): SsbTest | undefined {
  return getTests().find((t) => t.id === id);
}

export function getGtoTasks(): GtoTask[] {
  return processJson.gto_tasks.tasks as GtoTask[];
}

export function getGtoTask(id: string): GtoTask | undefined {
  return getGtoTasks().find((t) => t.id === id);
}

export const GTO_CONVENTION_NOTE: string = processJson.gto_tasks.convention_note;

export function getOlqFactors(): OlqFactor[] {
  return processJson.olq.factors as OlqFactor[];
}

export const OLQ_CONVENTION_NOTE: string = processJson.olq.convention_note;

/** All fifteen qualities, flattened, in factor order. */
export function getOlqs(): (Olq & { factorId: string; factorName: string })[] {
  return getOlqFactors().flatMap((factor) =>
    factor.qualities.map((q) => ({ ...q, factorId: factor.id, factorName: factor.name })),
  );
}

export function getOlq(id: string): (Olq & { factorId: string; factorName: string }) | undefined {
  return getOlqs().find((q) => q.id === id);
}

/**
 * The order a candidate moves through the module. Matches the real sequence:
 * screening, then the psychologist, then the GTO ground, then the interview,
 * then the conference.
 */
export const STAGE_ORDER: SsbStageId[] = [
  "screening",
  "psychology",
  "gto",
  "interview",
  "conference",
];

export function nextStage(current: SsbStageId): SsbStageId | undefined {
  return STAGE_ORDER[STAGE_ORDER.indexOf(current) + 1];
}

/**
 * True when a timing came from convention rather than an official publication,
 * so the UI can say so instead of implying the Services set this stopwatch.
 */
export function isConventionTiming(testId: string): boolean {
  return getTest(testId)?.timing.provenance === "convention";
}

/** Seconds a test allows per item, where the format has a per-item clock. */
export function perItemSeconds(testId: string): number | null {
  const timing = getTest(testId)?.timing;
  if (!timing) return null;
  return timing.per_item_seconds ?? timing.write_seconds ?? null;
}
