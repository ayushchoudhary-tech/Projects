// Paper generator — turns a sourced exam pattern into a concrete question
// paper. Pure and deterministic: the same (pattern, bank, seed) always yields
// the same paper, which is what lets an attempt be replayed for review.

import { findSyllabusSubject } from "./patterns";
import { getQuestions, questionsForMode, tagsForPaperSubject, topicAffinity } from "./bank";
import type {
  ExamPattern,
  GeneratedPaper,
  PaperQuestion,
  PaperShortfall,
  Question,
  Quota,
  TestMode,
} from "./types";

/**
 * mulberry32 — a small, fast, seedable PRNG. Math.random cannot be seeded, and
 * a reproducible paper is what makes an attempt reviewable after the fact.
 */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates using the supplied RNG. Returns a new array. */
export function shuffle<T>(items: T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Splits `total` across `weights` using the largest-remainder method, so the
 * parts always sum back to `total` exactly (plain rounding does not).
 */
export function apportion(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || weights.length === 0) return weights.map(() => 0);

  const exact = weights.map((w) => (w / sum) * total);
  const base = exact.map(Math.floor);
  let remaining = total - base.reduce((a, b) => a + b, 0);

  const order = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);

  for (const { index } of order) {
    if (remaining <= 0) break;
    base[index] += 1;
    remaining -= 1;
  }
  return base;
}

/**
 * Expands a pattern into per-subject quotas. A section whose split the
 * conducting body publishes is used as-is; otherwise the section's questions
 * are apportioned across its syllabus subjects in proportion to how many
 * topics each carries in the official syllabus.
 */
export function resolveQuotas(pattern: ExamPattern): Quota[] {
  const quotas: Quota[] = [];

  for (const section of pattern.sections) {
    const subjects = section.syllabus_subjects;
    if (subjects.length === 0) continue;

    const weights = subjects.map((name) => {
      const found = findSyllabusSubject(pattern, name);
      // An unmatched subject still deserves a share, hence the floor of 1.
      return Math.max(1, found?.subject.topics.length ?? 1);
    });
    const counts =
      subjects.length === 1 ? [section.questions] : apportion(section.questions, weights);

    subjects.forEach((name, i) => {
      if (counts[i] <= 0) return;
      quotas.push({
        section: section.name,
        syllabusSubject: name,
        tags: tagsForPaperSubject(name),
        requested: counts[i],
      });
    });
  }

  return quotas;
}

export interface GenerateOptions {
  mode?: TestMode;
  seed?: number;
  /** Injectable for tests; defaults to the shipped bank. */
  bank?: Question[];
}

/**
 * Builds a paper for `pattern`. When the bank cannot fill the full blueprint
 * the paper is served short rather than padded with repeats, the duration is
 * scaled to match, and every unfilled slot is reported in `shortfalls` so the
 * UI can say so plainly.
 */
export function generatePaper(
  pattern: ExamPattern,
  options: GenerateOptions = {},
): GeneratedPaper {
  const mode: TestMode = options.mode ?? "full";
  const seed = options.seed ?? Math.floor(Math.random() * 2 ** 31);
  const rng = makeRng(seed);

  const pool = questionsForMode(options.bank ?? getQuestions(), mode);
  const byTag = new Map<string, Question[]>();
  for (const q of pool) {
    const list = byTag.get(q.subject);
    if (list) list.push(q);
    else byTag.set(q.subject, [q]);
  }

  const quotas = resolveQuotas(pattern);
  const filled: Question[][] = quotas.map(() => []);
  const used = new Set<string>();

  // Phase 1 — affinity pass. Send each question to the quota whose syllabus
  // subject its topic genuinely matches, best match first. Without this every
  // maths question is equally eligible for the Algebra, Trigonometry and
  // Calculus slots (they all carry the single 'maths' tag), which files a
  // trigonometry identity under an "Algebra" heading.
  for (const q of shuffle(pool, rng)) {
    const ranked = quotas
      .map((quota, i) => ({
        i,
        score: quota.tags.includes(q.subject)
          ? topicAffinity(q.topic, quota.syllabusSubject)
          : 0,
      }))
      .filter((c) => c.score > 0)
      .sort((a, b) => b.score - a.score || a.i - b.i);

    for (const { i } of ranked) {
      if (filled[i].length < quotas[i].requested) {
        filled[i].push(q);
        used.add(q.id);
        break;
      }
    }
  }

  // Phase 2 — fill the slots affinity could not, from whatever the quota's
  // tags allow. A subject the bank holds no dedicated items for is still
  // served rather than silently dropped, and the shortfall is still reported.
  const leftovers = shuffle(
    pool.filter((q) => !used.has(q.id)),
    rng,
  );
  for (let i = 0; i < quotas.length; i++) {
    for (const q of leftovers) {
      if (filled[i].length >= quotas[i].requested) break;
      if (used.has(q.id) || !quotas[i].tags.includes(q.subject)) continue;
      filled[i].push(q);
      used.add(q.id);
    }
  }

  const questions: PaperQuestion[] = [];
  const shortfalls: PaperShortfall[] = [];

  quotas.forEach((quota, i) => {
    for (const q of filled[i]) {
      questions.push({ ...q, section: quota.section, syllabusSubject: quota.syllabusSubject });
    }
    if (filled[i].length < quota.requested) {
      shortfalls.push({
        section: quota.section,
        syllabusSubject: quota.syllabusSubject,
        requested: quota.requested,
        filled: filled[i].length,
      });
    }
  });

  const scaled = questions.length < pattern.total_questions;
  const durationMinutes = scaled
    ? Math.max(1, Math.round((questions.length / pattern.total_questions) * pattern.duration_minutes))
    : pattern.duration_minutes;

  return {
    patternId: pattern.id,
    mode,
    seed,
    questions,
    durationMinutes,
    scaled,
    shortfalls,
    generatedAt: new Date().toISOString(),
  };
}

/** Section-wise counts of a generated paper, in served order. */
export function paperSections(paper: GeneratedPaper): { name: string; count: number }[] {
  const sections: { name: string; count: number }[] = [];
  for (const q of paper.questions) {
    const last = sections[sections.length - 1];
    if (last && last.name === q.section) last.count += 1;
    else sections.push({ name: q.section, count: 1 });
  }
  return sections;
}
