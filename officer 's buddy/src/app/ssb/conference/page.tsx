"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getCurrentUser } from "@/modules/auth/storage";
import { buildConferenceSummary } from "@/modules/ssb/assessment";
import { getOlqFactors, getStages, OLQ_CONVENTION_NOTE } from "@/modules/ssb/process";
import { archiveSession, loadSession, markComplete, saveSession } from "@/modules/ssb/session";
import type { ConferenceSummary, EvidenceLevel, SsbSession } from "@/modules/ssb/types";

const EVIDENCE_STYLE: Record<EvidenceLevel, string> = {
  strong: "bg-emerald-100 text-emerald-800",
  some: "bg-sky-100 text-sky-800",
  thin: "bg-amber-100 text-amber-800",
  none: "bg-zinc-100 text-zinc-500",
};

const EVIDENCE_LABEL: Record<EvidenceLevel, string> = {
  strong: "Consistent evidence",
  some: "Partial evidence",
  thin: "Thin evidence",
  none: "No evidence yet",
};

const STANDING_LABEL = {
  thorough: "Rehearsal completed thoroughly",
  partial: "Rehearsal partly completed",
  minimal: "Rehearsal barely started",
} as const;

export default function ConferencePage() {
  const [email, setEmail] = useState<string | null>(null);
  const [session, setSession] = useState<SsbSession | null>(null);
  const [summary, setSummary] = useState<ConferenceSummary | null>(null);
  const [archived, setArchived] = useState(false);

  useEffect(() => {
    const user = getCurrentUser();
    if (!user) return;
    setEmail(user.email);
    const loaded = loadSession(user.email);
    setSession(loaded);
    if (loaded?.conference) setSummary(loaded.conference);
  }, []);

  function runConference() {
    if (!email || !session) return;
    const built = buildConferenceSummary(session);
    const next = markComplete({ ...session, conference: built }, "conference");
    setSession(saveSession(email, next));
    setSummary(built);
  }

  function finishAndArchive() {
    if (!email || !session) return;
    archiveSession(email, session);
    setArchived(true);
  }

  if (!session) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center bg-zinc-50 px-6">
        <p className="text-sm text-zinc-600">Start a rehearsal first.</p>
        <Link href="/ssb" className="mt-3 text-sm font-semibold text-emerald-700">
          ← SSB Mock
        </Link>
      </main>
    );
  }

  const stages = getStages();

  return (
    <main className="flex-1 bg-zinc-50">
      <div className="mx-auto max-w-md px-5 py-6 pb-16">
        <Link href="/ssb" className="text-xs font-semibold text-emerald-700">
          ← SSB Mock
        </Link>
        <h1 className="mt-2 text-xl font-bold text-emerald-950">Day 5 — Conference</h1>

        {archived ? (
          <>
            <p className="mt-3 text-xs leading-relaxed text-zinc-500">
              Rehearsal filed. Start another whenever you want — the point is to see the second
              one go better than the first.
            </p>
            <Link
              href="/ssb"
              className="mt-4 block rounded-lg bg-emerald-800 px-4 py-3 text-center text-sm font-bold text-white"
            >
              Back to SSB Mock
            </Link>
          </>
        ) : !summary ? (
          <>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              At a real board the president, the psychologist and the GTO now compare notes on
              you, and you wait outside. What follows here is not that. It is a readout of what
              you actually completed in this rehearsal, expressed in the vocabulary of Officer
              Like Qualities.
            </p>

            <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
              <p className="text-[12px] font-semibold text-zinc-800">Stages completed</p>
              <ul className="mt-2 space-y-1">
                {stages.map((stage) => {
                  const done = session.completed.includes(stage.id);
                  return (
                    <li key={stage.id} className="flex items-center justify-between text-[12px]">
                      <span className={done ? "text-zinc-700" : "text-zinc-400"}>{stage.name}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          done ? "bg-emerald-100 text-emerald-700" : "bg-zinc-100 text-zinc-400"
                        }`}
                      >
                        {done ? "✓" : "—"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <button
              onClick={runConference}
              className="mt-4 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white"
            >
              Hold the conference →
            </button>
          </>
        ) : (
          <>
            <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
              <p className="text-[11px] font-bold text-amber-900">Read this before the feedback</p>
              <p className="mt-1 text-[11px] leading-relaxed text-amber-800">{summary.disclaimer}</p>
            </div>

            <div className="mt-4 rounded-xl bg-emerald-900 p-5 text-emerald-50">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
                Practice standing
              </p>
              <p className="mt-1 text-lg font-bold">{STANDING_LABEL[summary.standing]}</p>
              <p className="mt-2 text-[11px] leading-relaxed text-emerald-200">
                {summary.standingReason}
              </p>
              <p className="mt-3 border-t border-emerald-800 pt-3 text-[11px] leading-relaxed text-emerald-200">
                This describes how much of the rehearsal you completed. It is deliberately not a
                recommendation — this app has no basis for one.
              </p>
            </div>

            {summary.strengths.length > 0 && (
              <section className="mt-6">
                <h2 className="text-sm font-bold text-emerald-900">Best-evidenced qualities</h2>
                <ul className="mt-2 space-y-1.5">
                  {summary.strengths.map((o) => (
                    <li
                      key={o.olqId}
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2"
                    >
                      <p className="text-[11px] font-bold text-emerald-900">{o.olqName}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-800">
                        {o.comment}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {summary.toWorkOn.length > 0 && (
              <section className="mt-6">
                <h2 className="text-sm font-bold text-emerald-900">Where to put the work</h2>
                <ul className="mt-2 space-y-1.5">
                  {summary.toWorkOn.map((o) => (
                    <li key={o.olqId} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                      <p className="text-[11px] font-bold text-amber-900">{o.olqName}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-amber-800">{o.comment}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="mt-6">
              <h2 className="text-sm font-bold text-emerald-900">All fifteen qualities</h2>
              {getOlqFactors().map((factor) => (
                <div key={factor.id} className="mt-3">
                  <p className="text-[11px] font-semibold text-zinc-500">{factor.name}</p>
                  <div className="mt-1.5 space-y-1.5">
                    {factor.qualities.map((q) => {
                      const obs = summary.observations.find((o) => o.olqId === q.id);
                      if (!obs) return null;
                      return (
                        <div key={q.id} className="rounded-lg border border-zinc-200 bg-white p-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[12px] font-bold text-zinc-900">{q.name}</p>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${EVIDENCE_STYLE[obs.evidence]}`}
                            >
                              {EVIDENCE_LABEL[obs.evidence]}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">
                            {q.description}
                          </p>
                          <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-700">
                            {obs.comment}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>

            <p className="mt-6 rounded-lg border border-zinc-200 bg-white p-3 text-[10px] leading-relaxed text-zinc-400">
              ⚠ {OLQ_CONVENTION_NOTE}
            </p>

            <button
              onClick={finishAndArchive}
              className="mt-4 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white"
            >
              File this rehearsal and finish →
            </button>
          </>
        )}
      </div>
    </main>
  );
}
