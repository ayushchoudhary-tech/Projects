// Stimulus selection for the psychology tests and the OIR screening set.
// Pure and seedable, reusing the Loop-4 generator's RNG so a rehearsal can be
// reproduced exactly the way a mock paper can.

import psychJson from "@/config/ssb-psych.json";
import { getQuestions } from "@/modules/mock-test/bank";
import { makeRng, shuffle } from "@/modules/mock-test/generator";
import type { Question } from "@/modules/mock-test/types";
import { getTest } from "./process";
import type { SelfDescriptionPrompt, TatPlate } from "./types";

export function getTatPlates(): TatPlate[] {
  return psychJson.tat_plates as TatPlate[];
}

export function getWatWords(): string[] {
  return psychJson.wat_words;
}

export function getSrtSituations(): string[] {
  return psychJson.srt_situations;
}

export function getSelfDescriptionPrompts(): SelfDescriptionPrompt[] {
  return psychJson.self_description_prompts as SelfDescriptionPrompt[];
}

/**
 * The OIR screening set. Reuses the Loop-4 question bank rather than carrying a
 * second copy: OIR is verbal and non-verbal reasoning, which is exactly the
 * 'reasoning' and 'military-aptitude' vocabulary already tagged there.
 */
export const OIR_TAGS = ["reasoning", "military-aptitude"];

export function oirPool(bank: Question[] = getQuestions()): Question[] {
  return bank.filter((q) => OIR_TAGS.includes(q.subject));
}

/**
 * Draws an OIR set. Returns fewer questions than the configured count when the
 * bank is short — the caller reports the shortfall rather than padding, the
 * same rule the mock-test generator follows.
 */
export function buildOirSet(seed: number, bank: Question[] = getQuestions()): Question[] {
  const wanted = getTest("oir")?.timing.items ?? 40;
  return shuffle(oirPool(bank), makeRng(seed)).slice(0, wanted);
}

/** WAT words for one sitting, shuffled so repeat runs differ. */
export function buildWatSet(seed: number): string[] {
  const wanted = getTest("wat")?.timing.words ?? 60;
  return shuffle(getWatWords(), makeRng(seed)).slice(0, wanted);
}

/** SRT situations for one sitting. */
export function buildSrtSet(seed: number): string[] {
  const wanted = getTest("srt")?.timing.situations ?? 60;
  return shuffle(getSrtSituations(), makeRng(seed)).slice(0, wanted);
}

/**
 * TAT plates in order. Not shuffled: the blank slide is traditionally last and
 * moving it would misrepresent the format.
 */
export function buildTatSet(): TatPlate[] {
  const plates = getTatPlates();
  const wanted = getTest("tat")?.timing.plates ?? plates.length;
  const pictures = plates.filter((p) => !p.blank).slice(0, Math.max(0, wanted - 1));
  const blank = plates.find((p) => p.blank);
  return blank ? [...pictures, blank] : pictures;
}

/** A PPDT plate for one sitting, drawn from the same abstract placeholder set. */
export function buildPpdtPlate(seed: number): TatPlate {
  const pictures = getTatPlates().filter((p) => !p.blank);
  return shuffle(pictures, makeRng(seed))[0];
}
