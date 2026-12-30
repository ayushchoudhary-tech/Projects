// Pulls Loops 1–5 into one read model.
//
// buildDashboard is pure — it takes the stored state of the other modules and
// returns the dashboard's view of it — so the aggregation is unit-testable and
// the "does the dashboard move when I complete a test?" question is answerable
// without a browser. loadDashboard is the thin localStorage wrapper.

import { loadAttempts, summarise, weakTopicsAcrossAttempts } from "@/modules/mock-test/attempts";
import { getPatternById } from "@/modules/mock-test/patterns";
import type { Attempt } from "@/modules/mock-test/types";
import { TAG_LABELS } from "@/modules/resources/data";
import { getSyllabi, syllabusStats } from "@/modules/syllabus/data";
import { loadProgress } from "@/modules/syllabus/progress";
import type { TopicProgress } from "@/modules/syllabus/types";
import { STAGE_ORDER } from "@/modules/ssb/process";
import { loadHistory, loadSession } from "@/modules/ssb/session";
import type { EvidenceLevel, SsbSession } from "@/modules/ssb/types";
import type {
  DashboardData,
  OlqRadarPoint,
  SubjectAccuracyRow,
  SyllabusProgressRow,
  TrendPoint,
  WeakTopicRow,
} from "./types";

export interface DashboardInputs {
  progress: TopicProgress;
  attempts: Attempt[];
  ssbSession: SsbSession | null;
  ssbHistory: SsbSession[];
}

/** Radar needs a number; this is a plotting value, not a score out of three. */
const EVIDENCE_VALUE: Record<EvidenceLevel, number> = {
  none: 0,
  thin: 1,
  some: 2,
  strong: 3,
};

export const EVIDENCE_MAX = 3;

/** "Paper I — Mathematics" → "Paper I", so the trend axis stays readable. */
export function shortPaperLabel(patternId: string): string {
  const pattern = getPatternById(patternId);
  if (!pattern) return patternId;
  const [head] = pattern.paper_name.split("—");
  return head.trim() || pattern.paper_name;
}

function syllabusRows(progress: TopicProgress): SyllabusProgressRow[] {
  return getSyllabi()
    .map((syllabus) => {
      const stats = syllabusStats(syllabus, progress);
      return {
        id: syllabus.id,
        exam: syllabus.exam,
        done: stats.done,
        total: stats.total,
        percent: stats.percent,
      };
    })
    .filter((row) => row.total > 0)
    .sort((a, b) => b.percent - a.percent || a.exam.localeCompare(b.exam));
}

/** Attempts oldest-first, so the line reads left to right in time. */
function trendPoints(attempts: Attempt[]): TrendPoint[] {
  return [...attempts]
    .sort((a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime())
    .map((a) => ({
      at: a.submittedAt,
      label: shortPaperLabel(a.patternId),
      patternId: a.patternId,
      percent: a.score.percent,
      marks: a.score.marks,
      maxMarks: a.score.maxMarks,
    }));
}

/**
 * Accuracy per subject across every attempt. Accuracy is over ATTEMPTED
 * questions — a skipped question is not a wrong one, and counting it as one
 * would quietly punish sensible exam strategy.
 */
function subjectAccuracy(attempts: Attempt[]): SubjectAccuracyRow[] {
  const totals = new Map<string, { correct: number; wrong: number }>();
  for (const attempt of attempts) {
    for (const subject of attempt.score.bySubject) {
      const entry = totals.get(subject.key) ?? { correct: 0, wrong: 0 };
      entry.correct += subject.correct;
      entry.wrong += subject.wrong;
      totals.set(subject.key, entry);
    }
  }

  return [...totals.entries()]
    .map(([key, t]) => {
      const attempted = t.correct + t.wrong;
      return {
        key,
        label: TAG_LABELS[key] ?? key,
        correct: t.correct,
        wrong: t.wrong,
        attempted,
        accuracy: attempted === 0 ? 0 : Math.round((t.correct / attempted) * 100),
      };
    })
    .filter((row) => row.attempted > 0)
    .sort((a, b) => a.accuracy - b.accuracy || b.attempted - a.attempted);
}

function weakTopicRows(attempts: Attempt[]): WeakTopicRow[] {
  return weakTopicsAcrossAttempts(attempts).map((t) => ({
    topic: t.topic,
    subject: t.subject,
    subjectLabel: TAG_LABELS[t.subject] ?? t.subject,
    correct: t.correct,
    total: t.total,
    accuracy: t.accuracy,
  }));
}

/** The most recent rehearsal that reached a conference, current run first. */
export function latestConference(session: SsbSession | null, history: SsbSession[]) {
  if (session?.conference) return session.conference;
  return history.find((run) => run.conference)?.conference;
}

function ssbSummary(session: SsbSession | null, history: SsbSession[]) {
  const conference = latestConference(session, history);
  const olq: OlqRadarPoint[] = (conference?.observations ?? []).map((o) => ({
    olqId: o.olqId,
    name: o.olqName,
    evidence: o.evidence,
    value: EVIDENCE_VALUE[o.evidence],
  }));

  const stagesDone = session?.completed.length ?? 0;
  return {
    started: session !== null || history.length > 0,
    stagesDone,
    stagesTotal: STAGE_ORDER.length,
    percent: Math.round((stagesDone / STAGE_ORDER.length) * 100),
    standing: conference?.standing,
    olq,
    completedRuns: history.length,
  };
}

export function buildDashboard(inputs: DashboardInputs): DashboardData {
  const syllabus = syllabusRows(inputs.progress);
  const done = syllabus.reduce((a, r) => a + r.done, 0);
  const total = syllabus.reduce((a, r) => a + r.total, 0);
  const summary = summarise(inputs.attempts);
  const ssb = ssbSummary(inputs.ssbSession, inputs.ssbHistory);

  return {
    hasAnyData: done > 0 || inputs.attempts.length > 0 || ssb.started,
    syllabus,
    syllabusOverall: {
      done,
      total,
      percent: total === 0 ? 0 : Math.round((done / total) * 100),
    },
    trend: trendPoints(inputs.attempts),
    attemptCount: inputs.attempts.length,
    bestPercent: summary.bestPercent,
    subjectAccuracy: subjectAccuracy(inputs.attempts),
    weakTopics: weakTopicRows(inputs.attempts),
    ssb,
  };
}

/** Reads every module's stored state for one user and aggregates it. */
export function loadDashboard(email: string): DashboardData {
  return buildDashboard({
    progress: loadProgress(email),
    attempts: loadAttempts(email),
    ssbSession: loadSession(email),
    ssbHistory: loadHistory(email),
  });
}
