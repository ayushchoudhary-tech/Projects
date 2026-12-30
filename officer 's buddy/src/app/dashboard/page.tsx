"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ChartCard from "@/components/dashboard/ChartCard";
import { BarChart, LineChart, RadarChart } from "@/components/dashboard/charts";
import { getCurrentUser } from "@/modules/auth/storage";
import { EVIDENCE_MAX, loadDashboard } from "@/modules/dashboard/aggregate";
import { buildRecommendations } from "@/modules/dashboard/recommend";
import type { DashboardData, Recommendation } from "@/modules/dashboard/types";
import { getStages } from "@/modules/ssb/process";

const TYPE_ICON: Record<string, string> = {
  video: "🎬",
  book: "📖",
  pdf: "📄",
  app: "📱",
  website: "🌐",
};

function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">{label}</p>
      <p className="mt-0.5 text-xl font-bold text-emerald-900">{value}</p>
      {hint && <p className="mt-0.5 text-[10px] leading-snug text-zinc-400">{hint}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);

  useEffect(() => {
    const user = getCurrentUser();
    if (!user) return;
    setEmail(user.email);
    const built = loadDashboard(user.email);
    setData(built);
    setRecommendations(buildRecommendations(built.weakTopics));
  }, []);

  if (!email) {
    return (
      <main className="flex-1 bg-zinc-50">
        <div className="mx-auto max-w-md px-5 py-8">
          <h1 className="text-2xl font-bold text-emerald-950">Dashboard</h1>
          <p className="mt-4 rounded-xl border border-zinc-200 bg-white p-4 text-xs leading-relaxed text-zinc-500">
            <Link href="/login" className="font-semibold text-emerald-700">
              Log in
            </Link>{" "}
            to see your syllabus coverage, mock test trend and SSB progress in one place.
          </p>
        </div>
      </main>
    );
  }

  if (!data) return null;

  const stages = getStages();

  return (
    <main className="flex-1 bg-zinc-50">
      <div className="mx-auto max-w-md px-5 py-8 pb-16">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-emerald-950">Dashboard</h1>
          <Link href="/" className="text-xs font-semibold text-emerald-700">
            ← Back
          </Link>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500">
          Everything you have actually done, in one place. Every number here traces back to a
          topic you ticked, a paper you sat or a rehearsal stage you finished.
        </p>

        {!data.hasAnyData ? (
          <div className="mt-5 rounded-xl border border-zinc-200 bg-white p-5">
            <p className="text-sm font-bold text-zinc-900">Nothing to show yet</p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              This dashboard fills itself in as you work. Start anywhere — the fastest way to see
              it move is to sit one mock test.
            </p>
            <div className="mt-3 space-y-2">
              <Link
                href="/mock-tests"
                className="block rounded-lg bg-emerald-800 px-4 py-2.5 text-center text-xs font-bold text-white"
              >
                Take a mock test →
              </Link>
              <Link
                href="/syllabus"
                className="block rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-center text-xs font-bold text-zinc-700"
              >
                Tick off syllabus topics
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <StatTile
                label="Syllabus"
                value={`${data.syllabusOverall.percent}%`}
                hint={`${data.syllabusOverall.done} of ${data.syllabusOverall.total} topics`}
              />
              <StatTile
                label="Mock tests"
                value={String(data.attemptCount)}
                hint={data.bestPercent !== null ? `best ${data.bestPercent}%` : "none yet"}
              />
              <StatTile
                label="SSB rehearsal"
                value={`${data.ssb.percent}%`}
                hint={`${data.ssb.stagesDone} of ${data.ssb.stagesTotal} stages`}
              />
              <StatTile
                label="Weak topics"
                value={String(data.weakTopics.length)}
                hint="from your mock answers"
              />
            </div>

            {/* ------------------------------------------------ score trend */}
            {data.trend.length > 0 && (
              <div className="mt-4">
                {data.trend.length === 1 ? (
                  <div className="rounded-xl border border-zinc-200 bg-white p-4">
                    <h2 className="text-sm font-bold text-zinc-900">Score trend</h2>
                    <p className="mt-2 text-2xl font-bold text-emerald-900">
                      {data.trend[0].percent}%
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      {data.trend[0].label} · {data.trend[0].marks}/{data.trend[0].maxMarks} marks.
                      One attempt so far — a second gives you a line to read.
                    </p>
                  </div>
                ) : (
                  <ChartCard
                    title="Score trend"
                    subtitle={`Net percentage after negative marking, ${data.trend.length} attempts.`}
                    columns={["Paper", "Date", "Score", "%"]}
                    rows={data.trend.map((p) => [
                      p.label,
                      new Date(p.at).toLocaleDateString(),
                      `${p.marks}/${p.maxMarks}`,
                      `${p.percent}%`,
                    ])}
                    footnote="Negative marking can put a score below zero; the axis shows it rather than clipping it."
                  >
                    <LineChart
                      points={data.trend.map((p) => ({
                        // The axis carries the date: this is a trend over time,
                        // and repeating the same paper name at every point
                        // would say nothing.
                        label: new Date(p.at).toLocaleDateString(undefined, {
                          day: "numeric",
                          month: "short",
                        }),
                        value: p.percent,
                        caption: `${p.label} — ${p.percent}% (${p.marks}/${p.maxMarks}) on ${new Date(p.at).toLocaleDateString()}`,
                      }))}
                    />
                  </ChartCard>
                )}
              </div>
            )}

            {/* -------------------------------------------- subject accuracy */}
            {data.subjectAccuracy.length > 0 && (
              <div className="mt-4">
                <ChartCard
                  title="Accuracy by subject"
                  subtitle="Share of attempted questions you got right, across every mock test. Weakest first."
                  columns={["Subject", "Correct", "Attempted", "Accuracy"]}
                  rows={data.subjectAccuracy.map((s) => [s.label, s.correct, s.attempted, `${s.accuracy}%`])}
                  footnote="Accuracy is over questions you attempted — a skipped question is not counted as wrong."
                >
                  <BarChart
                    data={data.subjectAccuracy.map((s) => ({
                      label: s.label,
                      value: s.accuracy,
                      caption: `${s.label}: ${s.correct} of ${s.attempted} attempted correct (${s.accuracy}%)`,
                    }))}
                  />
                </ChartCard>
              </div>
            )}

            {/* ---------------------------------------------- recommendations */}
            {recommendations.length > 0 && (
              <section className="mt-6">
                <h2 className="text-sm font-bold text-emerald-900">What to work on next</h2>
                <div className="mt-2 space-y-3">
                  {recommendations.map((rec) => (
                    <div key={rec.subject} className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-[12px] font-bold text-amber-900">{rec.subjectLabel}</p>
                        <p className="shrink-0 text-[11px] font-semibold text-amber-800">
                          {rec.accuracy}%
                        </p>
                      </div>
                      <ul className="mt-1 flex flex-wrap gap-1">
                        {rec.topics.map((t) => (
                          <li
                            key={t.topic}
                            className="rounded-full border border-amber-300 bg-white px-2 py-0.5 text-[10px] text-amber-900"
                          >
                            {t.topic} · {t.accuracy}%
                          </li>
                        ))}
                      </ul>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-amber-800">
                        {rec.reason}
                      </p>

                      {rec.resources.length > 0 ? (
                        <ul className="mt-2 space-y-1.5">
                          {rec.resources.map((r) => (
                            <li key={r.id}>
                              <a
                                href={r.source_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-start gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2"
                              >
                                <span aria-hidden>{TYPE_ICON[r.type] ?? "🔗"}</span>
                                <span className="min-w-0">
                                  <span className="block text-[11px] font-semibold text-zinc-900">
                                    {r.title}
                                  </span>
                                  <span className="block text-[10px] text-zinc-500">
                                    {r.provider} · {r.cost === "free" ? "Free" : "Paid"} ·{" "}
                                    {r.rating === null ? "Unrated" : `${r.rating}★`}
                                  </span>
                                </span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : null}

                      <Link
                        href={`/resources?tag=${rec.subject}`}
                        className="mt-2 inline-block text-[11px] font-semibold text-emerald-800"
                      >
                        All {rec.subjectLabel} resources →
                      </Link>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* ------------------------------------------------------- OLQ radar */}
            {data.ssb.olq.length >= 3 && (
              <div className="mt-6">
                <ChartCard
                  title="SSB — evidence by Officer Like Quality"
                  subtitle="How much rehearsal evidence each quality has, from your last conference. This is coverage, not a rating of you."
                  columns={["Quality", "Evidence"]}
                  rows={data.ssb.olq.map((o) => [o.name, o.evidence])}
                  footnote="None · Thin · Some · Consistent. A quality scores low here when the stages that would show it were skipped, not because you lack it."
                >
                  <RadarChart
                    max={EVIDENCE_MAX}
                    axes={data.ssb.olq.map((o) => ({
                      label: o.name,
                      value: o.value,
                      caption: `${o.name}: ${o.evidence} evidence`,
                    }))}
                  />
                </ChartCard>
              </div>
            )}

            {/* ------------------------------------------------ SSB stage list */}
            {data.ssb.started && (
              <section className="mt-6">
                <h2 className="text-sm font-bold text-emerald-900">SSB rehearsal</h2>
                <div className="mt-2 rounded-xl border border-zinc-200 bg-white p-4">
                  <div className="mb-1 flex justify-between text-[11px] text-zinc-500">
                    <span>
                      {data.ssb.stagesDone}/{data.ssb.stagesTotal} stages
                    </span>
                    <span>{data.ssb.percent}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${data.ssb.percent}%` }}
                    />
                  </div>
                  <ul className="mt-3 space-y-1">
                    {stages.map((stage, i) => (
                      <li key={stage.id} className="flex items-center justify-between text-[11px]">
                        <span className={i < data.ssb.stagesDone ? "text-zinc-700" : "text-zinc-400"}>
                          {stage.name}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            i < data.ssb.stagesDone
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-zinc-100 text-zinc-400"
                          }`}
                        >
                          {i < data.ssb.stagesDone ? "✓" : "—"}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {data.ssb.completedRuns > 0 && (
                    <p className="mt-2 text-[10px] text-zinc-400">
                      {data.ssb.completedRuns} completed rehearsal
                      {data.ssb.completedRuns > 1 ? "s" : ""} filed.
                    </p>
                  )}
                  <Link
                    href="/ssb"
                    className="mt-3 block rounded-lg bg-emerald-800 px-4 py-2.5 text-center text-xs font-bold text-white"
                  >
                    Continue rehearsal →
                  </Link>
                </div>
              </section>
            )}

            {/* --------------------------------------------- syllabus coverage */}
            {data.syllabus.some((s) => s.done > 0) && (
              <section className="mt-6">
                <h2 className="text-sm font-bold text-emerald-900">Syllabus coverage</h2>
                <div className="mt-2 space-y-2">
                  {data.syllabus
                    .filter((s) => s.done > 0)
                    .map((s) => (
                      <Link
                        key={s.id}
                        href={`/syllabus/${s.id}`}
                        className="block rounded-lg border border-zinc-200 bg-white p-3"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="min-w-0 truncate text-[12px] font-semibold text-zinc-800">
                            {s.exam}
                          </p>
                          <p className="shrink-0 text-[11px] text-zinc-500">
                            {s.done}/{s.total} · {s.percent}%
                          </p>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                          <div
                            className="h-full rounded-full bg-emerald-600"
                            style={{ width: `${s.percent}%` }}
                          />
                        </div>
                      </Link>
                    ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
