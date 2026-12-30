// Conference stage (5e) — compiles the whole rehearsal into OLQ-framed
// developmental feedback.
//
// The hard rule here: this module reports only what it can actually observe —
// how much of each test the candidate completed, how much lapsed on the clock,
// how substantial their written answers were, and (for OIR alone) how many
// answers were right. It does NOT judge the content of a TAT story or an
// interview answer, because nothing in this app can do that the way an
// assessor does. Every output is phrased as evidence and practice feedback,
// and the module never emits a recommendation.

import { getOlqs, STAGE_ORDER } from "./process";
import type {
  ConferenceSummary,
  EvidenceLevel,
  OlqObservation,
  PracticeStanding,
  SsbSession,
  SsbStageId,
} from "./types";

export const DISCLAIMER =
  "Practice feedback only. A real SSB assessment is made by a psychologist, a Group Testing Officer and an interviewing officer who watch you over five days, and by the board in conference. This app sees only what you typed and how much of it you finished. Nothing here predicts, or should be read as, a selection outcome.";

/** A single observable measure, always between 0 and 1. */
interface Signal {
  value: number;
  detail: string;
}

type SignalKey =
  | "oir_accuracy"
  | "oir_completion"
  | "ppdt_completion"
  | "tat_completion"
  | "tat_on_time"
  | "wat_completion"
  | "srt_completion"
  | "sd_completion"
  | "gto_completion"
  | "gto_planning"
  | "interview_engagement";

type Signals = Partial<Record<SignalKey, Signal>>;

function ratio(part: number, whole: number): number {
  return whole <= 0 ? 0 : Math.min(1, part / whole);
}

/** Words in a free-text answer — the only proxy for substance we can honestly use. */
function words(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Fraction of answers that are more than a token gesture. */
function substantive(texts: string[], minWords: number): number {
  if (texts.length === 0) return 0;
  return ratio(texts.filter((t) => words(t) >= minWords).length, texts.length);
}

export function collectSignals(session: SsbSession): Signals {
  const signals: Signals = {};

  if (session.oir) {
    const { correct, attempted, total } = session.oir;
    signals.oir_accuracy = {
      value: ratio(correct, Math.max(1, attempted)),
      detail: `${correct} of ${attempted} attempted OIR questions correct`,
    };
    signals.oir_completion = {
      value: ratio(attempted, total),
      detail: `${attempted} of ${total} OIR questions attempted${session.oir.timeUp ? " before time ran out" : ""}`,
    };
  }

  if (session.ppdt) {
    const parts = [session.ppdt.perception, session.ppdt.story];
    signals.ppdt_completion = {
      value: substantive(parts, 15),
      detail: `PPDT story of ${words(session.ppdt.story)} words${session.ppdt.timeUp ? ", cut off by the clock" : ""}`,
    };
  }

  const psych = session.psychology;
  if (psych) {
    if (psych.tat.length > 0) {
      signals.tat_completion = {
        value: substantive(psych.tat.map((s) => s.story), 25),
        detail: `${psych.tat.filter((s) => words(s.story) >= 25).length} of ${psych.tat.length} TAT stories written out`,
      };
      signals.tat_on_time = {
        value: ratio(psych.tat.filter((s) => !s.timeUp).length, psych.tat.length),
        detail: `${psych.tat.filter((s) => s.timeUp).length} TAT stories ran out of time`,
      };
    }
    if (psych.wat.length > 0) {
      const answered = psych.wat.filter((w) => w.response.trim().length > 0).length;
      signals.wat_completion = {
        value: ratio(answered, psych.wat.length),
        detail: `${answered} of ${psych.wat.length} words answered inside the 15-second clock`,
      };
    }
    if (psych.srt.length > 0) {
      const answered = psych.srt.filter((s) => words(s.response) >= 4).length;
      signals.srt_completion = {
        value: ratio(answered, psych.srt.length),
        detail: `${answered} of ${psych.srt.length} situations answered with a real course of action`,
      };
    }
    if (psych.selfDescription.length > 0) {
      signals.sd_completion = {
        value: substantive(psych.selfDescription.map((s) => s.response), 30),
        detail: `${psych.selfDescription.filter((s) => words(s.response) >= 30).length} of ${psych.selfDescription.length} self-description prompts answered in depth`,
      };
    }
  }

  if (session.gto && session.gto.length > 0) {
    const allAnswers = session.gto.flatMap((g) => g.answers.map((a) => a.answer));
    signals.gto_completion = {
      value: substantive(allAnswers, 12),
      detail: `${session.gto.length} GTO tasks reflected on`,
    };
    signals.gto_planning = {
      value: substantive(
        session.gto.map((g) => g.plan).filter((p) => p !== undefined),
        25,
      ),
      detail: `${session.gto.filter((g) => words(g.plan) >= 25).length} written plans`,
    };
  }

  if (session.interview) {
    const answers = session.interview.messages.filter((m) => m.role === "candidate");
    signals.interview_engagement = {
      value: substantive(answers.map((a) => a.content), 15),
      detail: `${answers.length} interview answers, ${answers.filter((a) => words(a.content) >= 15).length} of them developed`,
    };
  }

  return signals;
}

/**
 * Which observable signals bear on which quality. Kept deliberately modest:
 * a signal is listed only where completing that test genuinely says something
 * about that quality, and no signal is claimed to measure character.
 */
const OLQ_SIGNALS: Record<string, SignalKey[]> = {
  "effective-intelligence": ["oir_accuracy", "srt_completion", "gto_planning"],
  "reasoning-ability": ["oir_accuracy", "oir_completion"],
  "organising-ability": ["gto_planning", "srt_completion"],
  "power-of-expression": ["ppdt_completion", "tat_completion", "sd_completion", "interview_engagement"],
  "social-adaptability": ["sd_completion", "interview_engagement"],
  cooperation: ["gto_completion"],
  "sense-of-responsibility": ["srt_completion", "gto_completion"],
  initiative: ["gto_completion", "ppdt_completion"],
  "self-confidence": ["sd_completion", "interview_engagement"],
  "speed-of-decision": ["wat_completion", "tat_on_time", "oir_completion"],
  "ability-to-influence": ["gto_completion", "interview_engagement"],
  liveliness: ["wat_completion", "tat_completion"],
  determination: ["tat_completion", "srt_completion", "oir_completion"],
  courage: ["sd_completion", "gto_completion"],
  stamina: ["tat_on_time", "srt_completion", "wat_completion"],
};

function levelFor(value: number, present: boolean): EvidenceLevel {
  if (!present) return "none";
  if (value >= 0.75) return "strong";
  if (value >= 0.4) return "some";
  return "thin";
}

function commentFor(
  name: string,
  level: EvidenceLevel,
  details: string[],
): string {
  if (level === "none") {
    return `No rehearsal evidence yet — the stages that would show ${name.toLowerCase()} were not completed.`;
  }
  const basis = details.join("; ");
  if (level === "strong") {
    return `Consistent evidence across the rehearsal: ${basis}. Keep this up under real time pressure.`;
  }
  if (level === "some") {
    return `Partial evidence: ${basis}. Finishing more of these under the clock would show this more clearly.`;
  }
  return `Thin evidence: ${basis}. This is the area where more of the rehearsal needs completing before it says anything.`;
}

export function buildObservations(session: SsbSession): OlqObservation[] {
  const signals = collectSignals(session);

  return getOlqs().map((olq) => {
    const keys = OLQ_SIGNALS[olq.id] ?? [];
    const present = keys.map((k) => signals[k]).filter((s): s is Signal => s !== undefined);

    const value =
      present.length === 0 ? 0 : present.reduce((a, s) => a + s.value, 0) / present.length;
    const level = levelFor(value, present.length > 0);

    return {
      olqId: olq.id,
      olqName: olq.name,
      factorId: olq.factorId,
      factorName: olq.factorName,
      evidence: level,
      sources: present.map((s) => s.detail),
      comment: commentFor(olq.name, level, present.map((s) => s.detail)),
    };
  });
}

const STANDING_REASON: Record<PracticeStanding, string> = {
  thorough:
    "You went through the whole sequence and answered substantially at each stage, which is what makes the feedback below worth reading.",
  partial:
    "You completed part of the sequence. The qualities tied to the stages you skipped have no evidence behind them yet.",
  minimal:
    "Very little of the sequence was completed, so most of the observations below rest on nothing. Treat this as a starting point, not a picture of you.",
};

export function standingFor(session: SsbSession, observations: OlqObservation[]): PracticeStanding {
  const stagesDone = session.completed.length;
  const withEvidence = observations.filter((o) => o.evidence !== "none").length;
  const strong = observations.filter((o) => o.evidence === "strong").length;

  if (stagesDone >= 4 && withEvidence >= 12 && strong >= 5) return "thorough";
  if (stagesDone >= 2 && withEvidence >= 6) return "partial";
  return "minimal";
}

/**
 * Builds the conference summary. Note what it does not contain: any verdict,
 * score out of a maximum, or recommendation. The board's decision is not
 * something this app is in a position to imitate, and imitating it would be
 * the one genuinely harmful thing this module could do.
 */
export function buildConferenceSummary(session: SsbSession): ConferenceSummary {
  const observations = buildObservations(session);
  const standing = standingFor(session, observations);

  const ranked = [...observations].sort((a, b) => {
    const order: Record<EvidenceLevel, number> = { strong: 0, some: 1, thin: 2, none: 3 };
    return order[a.evidence] - order[b.evidence] || a.olqName.localeCompare(b.olqName);
  });

  return {
    generatedAt: new Date().toISOString(),
    standing,
    standingReason: STANDING_REASON[standing],
    stagesCompleted: session.completed,
    stagesSkipped: STAGE_ORDER.filter((s: SsbStageId) => !session.completed.includes(s)),
    observations,
    strengths: ranked.filter((o) => o.evidence === "strong").slice(0, 5),
    toWorkOn: ranked.filter((o) => o.evidence === "thin" || o.evidence === "some").slice(0, 5),
    disclaimer: DISCLAIMER,
  };
}
