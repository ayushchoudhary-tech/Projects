"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getCurrentUser } from "@/modules/auth/storage";
import { getQuestions, questionsForMode } from "@/modules/mock-test/bank";
import { generatePaper } from "@/modules/mock-test/generator";
import { getPatternsByExam } from "@/modules/mock-test/patterns";
import { loadAttempts, summarise } from "@/modules/mock-test/attempts";
import { daysSinceVerified, getSyllabusById, STALE_AFTER_DAYS } from "@/modules/syllabus/data";
import type { Attempt, ExamPattern, TestMode } from "@/modules/mock-test/types";

function PatternCard({
  pattern,
  mode,
  attempts,
}: {
  pattern: ExamPattern;
  mode: TestMode;
  attempts: Attempt[];
}) {
  // A fixed seed only measures how much of the blueprint the bank can fill;
  // the real paper is generated with a fresh seed when the test starts.
  const preview = useMemo(() => generatePaper(pattern, { seed: 0, mode }), [pattern, mode]);
  const summary = summarise(attempts.filter((a) => a.patternId === pattern.id && a.mode === mode));
  const stale = daysSinceVerified(pattern) > STALE_AFTER_DAYS;
  const served = preview.questions.length;
  const coverage = Math.round((served / pattern.total_questions) * 100);

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-bold text-zinc-900 leading-snug">{pattern.paper_name}</h3>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
            stale ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
          }`}
        >
          {stale ? "⚠ RE-VERIFY" : `✓ ${pattern.last_verified}`}
        </span>
      </div>

      <p className="mt-1 text-[11px] text-zinc-500">
        {pattern.total_questions} questions · {pattern.total_marks} marks ·{" "}
        {pattern.duration_minutes} min
      </p>
      <p className="text-[11px] text-red-500/80">− {pattern.marking_note}</p>

      {served === 0 ? (
        <p className="mt-3 rounded-lg bg-zinc-50 border border-zinc-200 px-3 py-2 text-[11px] text-zinc-500 leading-relaxed">
          {mode === "pyq"
            ? "No verified previous-year questions in the bank for this paper yet. PYQ practice stays empty until real past papers are added with their year and source."
            : "No questions available for this paper yet."}
        </p>
      ) : (
        <>
          <div className="mt-3">
            <div className="flex justify-between text-[11px] text-zinc-500 mb-1">
              <span>
                {served}/{pattern.total_questions} questions available
              </span>
              <span>{coverage}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-zinc-100 overflow-hidden">
              <div
                className={`h-full rounded-full ${coverage === 100 ? "bg-emerald-600" : "bg-amber-500"}`}
                style={{ width: `${coverage}%` }}
              />
            </div>
            {preview.scaled && (
              <p className="mt-1.5 text-[10px] text-amber-700 leading-relaxed">
                Bank is short of a full paper, so this runs as a scaled mock:{" "}
                {served} questions in {preview.durationMinutes} min, keeping the official
                subject mix and marking scheme.
              </p>
            )}
          </div>

          {summary.attempts > 0 && (
            <p className="mt-2 text-[11px] text-zinc-500">
              {summary.attempts} attempt{summary.attempts > 1 ? "s" : ""} · best{" "}
              <span className="font-semibold text-emerald-700">{summary.bestPercent}%</span> ·
              last {summary.lastPercent}%
            </p>
          )}

          <Link
            href={`/mock-tests/${pattern.id}?mode=${mode}`}
            className="mt-3 block rounded-lg bg-emerald-800 px-4 py-2.5 text-center text-xs font-bold text-white active:scale-[0.99] transition"
          >
            Start {mode === "pyq" ? "PYQ practice" : "mock test"} →
          </Link>
        </>
      )}
    </div>
  );
}

export default function MockTestsPage() {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loggedIn, setLoggedIn] = useState(false);
  const [mode, setMode] = useState<TestMode>("full");
  // Deep-link from a syllabus or an eligibility card: /mock-tests?exam=<syllabusId>
  const [exam, setExam] = useState("");

  useEffect(() => {
    const user = getCurrentUser();
    if (user) {
      setLoggedIn(true);
      setAttempts(loadAttempts(user.email));
    }
    const e = new URLSearchParams(window.location.search).get("exam");
    if (e) setExam(e);
  }, []);

  const examSyllabus = exam ? getSyllabusById(exam) : undefined;
  const groups = getPatternsByExam()
    .map((g) => ({
      exam: g.exam,
      patterns: exam ? g.patterns.filter((p) => p.syllabus_ids.includes(exam)) : g.patterns,
    }))
    .filter((g) => g.patterns.length > 0);
  const pyqCount = questionsForMode(getQuestions(), "pyq").length;

  return (
    <main className="flex-1 bg-zinc-50">
      <div className="max-w-md mx-auto px-5 py-8 pb-16">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-emerald-950">Mock Tests</h1>
          <Link href="/" className="text-xs font-semibold text-emerald-700">
            ← Back
          </Link>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500">
          Full-length papers built to the official pattern — question count, subject mix,
          duration and negative marking all come from the notification.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-white border border-zinc-200 p-1">
          {(["full", "pyq"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
                mode === m ? "bg-emerald-800 text-white" : "text-zinc-500"
              }`}
            >
              {m === "full" ? "Full mock" : `PYQ only (${pyqCount})`}
            </button>
          ))}
        </div>

        {examSyllabus && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
            <p className="text-[11px] leading-relaxed text-emerald-900">
              Showing papers for <span className="font-bold">{examSyllabus.exam}</span> only.
            </p>
            <Link
              href="/mock-tests"
              className="shrink-0 text-[11px] font-bold text-emerald-700 underline"
            >
              All exams
            </Link>
          </div>
        )}

        {mode === "pyq" && (
          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
            PYQ mode serves only genuine previous-year questions, each carrying its exam
            year and source. The bank holds {pyqCount} such question
            {pyqCount === 1 ? "" : "s"} today — authored practice questions are never
            relabelled as past papers to fill this mode.
          </p>
        )}

        {!loggedIn && (
          <p className="mt-4 rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-500">
            <Link href="/login" className="font-semibold text-emerald-700">
              Log in
            </Link>{" "}
            to save your attempts and track weak areas.
          </p>
        )}

        {groups.length === 0 && (
          <p className="mt-6 rounded-xl border border-zinc-200 bg-white p-4 text-xs leading-relaxed text-zinc-500">
            No mock paper is published for this exam yet — see the note below on which
            exams are deliberately excluded.{" "}
            <Link href="/mock-tests" className="font-semibold text-emerald-700">
              Browse all papers
            </Link>
            .
          </p>
        )}

        {groups.map((group) => (
          <section key={group.exam} className="mt-6">
            <h2 className="text-sm font-bold text-emerald-900">{group.exam}</h2>
            <div className="mt-2 space-y-3">
              {group.patterns.map((pattern) => (
                <PatternCard
                  key={pattern.id}
                  pattern={pattern}
                  mode={mode}
                  attempts={attempts}
                />
              ))}
            </div>
          </section>
        ))}

        <p className="mt-8 rounded-lg border border-zinc-200 bg-white p-3 text-[10px] leading-relaxed text-zinc-400">
          INET, ACC and TES are not listed: the first publishes no per-question deduction or
          paper total, and the other two publish no question count (TES shortlists on JEE
          Main). A paper is added here only once its scheme of examination is on record.
        </p>
      </div>
    </main>
  );
}
