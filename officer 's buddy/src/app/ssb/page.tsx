"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getCurrentUser } from "@/modules/auth/storage";
import { getStages, getTest } from "@/modules/ssb/process";
import { piqCompleteness } from "@/modules/ssb/piq";
import {
  loadSession,
  newSession,
  nextIncompleteStage,
  saveSession,
  sessionProgress,
} from "@/modules/ssb/session";
import type { SsbSession, SsbStageId } from "@/modules/ssb/types";

const STAGE_HREF: Record<SsbStageId, string> = {
  screening: "/ssb/screening",
  psychology: "/ssb/psychology",
  gto: "/ssb/gto",
  interview: "/ssb/interview",
  conference: "/ssb/conference",
};

export default function SsbHubPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [session, setSession] = useState<SsbSession | null>(null);

  useEffect(() => {
    const user = getCurrentUser();
    if (user) {
      setEmail(user.email);
      setSession(loadSession(user.email));
    }
  }, []);

  const stages = getStages();
  const progress = sessionProgress(session);
  const next = nextIncompleteStage(session);
  const piq = piqCompleteness(session?.piq ?? {});

  function start() {
    if (!email) return;
    setSession(saveSession(email, newSession()));
  }

  return (
    <main className="flex-1 bg-zinc-50">
      <div className="mx-auto max-w-md px-5 py-8 pb-16">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-emerald-950">SSB Mock</h1>
          <Link href="/dashboard" className="text-xs font-semibold text-emerald-700">
            📊 My progress
          </Link>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500">
          A rehearsal of the five-day Services Selection Board process: screening, the
          psychologist, the GTO ground, the interview and the conference.
        </p>

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-[11px] font-bold text-amber-900">This is practice, not assessment</p>
          <p className="mt-1 text-[11px] leading-relaxed text-amber-800">
            A real SSB result comes from assessors who watch you for five days and then confer.
            This module gives you the shape of each stage and developmental feedback on what you
            completed. It does not score you and never says whether you would be recommended.
          </p>
        </div>

        {!email ? (
          <p className="mt-4 rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-500">
            <Link href="/login" className="font-semibold text-emerald-700">
              Log in
            </Link>{" "}
            to start a rehearsal — it runs over several sittings, so it has to be saved.
          </p>
        ) : !session ? (
          <button
            onClick={start}
            className="mt-4 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white transition active:scale-[0.99]"
          >
            Begin rehearsal →
          </button>
        ) : (
          <>
            <div className="mt-4 rounded-xl bg-emerald-900 p-4 text-emerald-50">
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="font-semibold">Rehearsal progress</span>
                <span>
                  {progress.done}/{progress.total} stages
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-emerald-800">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              {next && (
                <Link
                  href={STAGE_HREF[next]}
                  className="mt-3 block rounded-lg bg-amber-400 px-4 py-2.5 text-center text-xs font-bold text-emerald-950"
                >
                  Continue → {stages.find((s) => s.id === next)?.name}
                </Link>
              )}
            </div>

            <Link
              href="/ssb/piq"
              className="mt-3 flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-4"
            >
              <div>
                <p className="text-sm font-bold text-zinc-900">Personal Information Questionnaire</p>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  Fill this first — the interview is built from your own answers.
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  piq.missingRequired.length === 0
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                {piq.percent}%
              </span>
            </Link>
          </>
        )}

        <section className="mt-6">
          <h2 className="text-sm font-bold text-emerald-900">The five days</h2>
          <div className="mt-2 space-y-2">
            {stages.map((stage) => {
              const done = session?.completed.includes(stage.id);
              const isNext = next === stage.id;
              return (
                <Link
                  key={stage.id}
                  href={session ? STAGE_HREF[stage.id] : "/ssb"}
                  className={`block rounded-xl border bg-white p-4 ${
                    isNext ? "border-emerald-500" : "border-zinc-200"
                  } ${session ? "" : "pointer-events-none opacity-60"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                        {stage.day}
                      </p>
                      <h3 className="text-sm font-bold text-zinc-900">{stage.name}</h3>
                    </div>
                    {done && (
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        ✓ Done
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                    {stage.description}
                  </p>
                  <p className="mt-1.5 flex flex-wrap gap-1">
                    {stage.tests.map((testId) => {
                      const test = getTest(testId);
                      if (!test) return null;
                      return (
                        <span
                          key={testId}
                          className="rounded-full border border-zinc-200 px-2 py-0.5 text-[10px] text-zinc-500"
                        >
                          {test.name}
                        </span>
                      );
                    })}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>

        <div className="mt-8 rounded-lg border border-zinc-200 bg-white p-3 text-[10px] leading-relaxed text-zinc-400">
          <p className="font-semibold text-zinc-500">What is sourced and what is not</p>
          <p className="mt-1">
            The two-stage structure and the names of the tests are stated in official call-up
            instructions on joinindianarmy.nic.in and on the AFSB testing page at
            careerairforce.gov.in.
          </p>
          <p className="mt-1 text-amber-600/90">
            ⚠ The Services do not publish the per-test timings, the individual GTO task names, or
            the list of Officer Like Qualities. Everything of that kind in this module follows
            widely-reported convention and is labelled where it appears. Treat those timings as a
            rehearsal setting, not a published rule.
          </p>
        </div>
      </div>
    </main>
  );
}
