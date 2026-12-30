"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Timer, { formatClock } from "@/components/mock-test/Timer";
import { getCurrentUser } from "@/modules/auth/storage";
import {
  clearInProgress,
  loadInProgress,
  remainingSeconds,
  saveAttempt,
  saveInProgress,
} from "@/modules/mock-test/attempts";
import { generatePaper, paperSections } from "@/modules/mock-test/generator";
import { getPatternById } from "@/modules/mock-test/patterns";
import { outcomeOf, scoreQuestions } from "@/modules/mock-test/scoring";
import { TAG_LABELS } from "@/modules/resources/data";
import type {
  AnswerMap,
  ExamPattern,
  GeneratedPaper,
  ScoreResult,
  TestMode,
} from "@/modules/mock-test/types";

type Phase = "intro" | "running" | "done";

const OPTION_LABELS = ["A", "B", "C", "D"];

/** Fresh seed per sitting, so two attempts at the same paper differ. */
function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

export default function MockTestRunnerPage() {
  const params = useParams<{ patternId: string }>();
  const pattern = getPatternById(params.patternId);

  const [phase, setPhase] = useState<Phase>("intro");
  const [mode, setMode] = useState<TestMode>("full");
  const [email, setEmail] = useState<string | null>(null);
  const [paper, setPaper] = useState<GeneratedPaper | null>(null);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [marked, setMarked] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [score, setScore] = useState<ScoreResult | null>(null);
  const [autoSubmitted, setAutoSubmitted] = useState(false);
  const [resumable, setResumable] = useState<{ seconds: number; mode: TestMode } | null>(null);
  const [showPalette, setShowPalette] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // Per-question time. A ref, not state: it changes on every navigation and
  // must never re-render the paper. It is copied into state at submit so the
  // result view reads a value, not a ref, during render.
  const timeRef = useRef<Record<string, number>>({});
  const enteredAtRef = useRef<number>(0);
  const [timeSpentMap, setTimeSpentMap] = useState<Record<string, number>>({});

  useEffect(() => {
    const user = getCurrentUser();
    if (user) setEmail(user.email);

    const urlMode = new URLSearchParams(window.location.search).get("mode");
    const chosen: TestMode = urlMode === "pyq" ? "pyq" : "full";
    setMode(chosen);

    if (user && pattern) {
      const saved = loadInProgress(user.email, pattern.id);
      if (saved) {
        const left = remainingSeconds(saved);
        if (left > 0) setResumable({ seconds: left, mode: saved.mode });
        else clearInProgress(user.email, pattern.id);
      }
    }
  }, [pattern]);

  const current = paper?.questions[index];

  /** Adds the time since the last navigation to whichever question was open. */
  const commitTime = useCallback((questionId: string | undefined) => {
    const now = Date.now();
    if (questionId) {
      const spent = Math.round((now - enteredAtRef.current) / 1000);
      timeRef.current[questionId] = (timeRef.current[questionId] ?? 0) + spent;
    }
    enteredAtRef.current = now;
  }, []);

  const persist = useCallback(
    (nextAnswers: AnswerMap, nextMarked: string[], activePaper: GeneratedPaper, start: number) => {
      if (!email) return;
      saveInProgress(email, {
        patternId: activePaper.patternId,
        mode: activePaper.mode,
        seed: activePaper.seed,
        questionIds: activePaper.questions.map((q) => q.id),
        answers: nextAnswers,
        markedForReview: nextMarked,
        startedAt: new Date(start).toISOString(),
        durationMinutes: activePaper.durationMinutes,
        timePerQuestion: timeRef.current,
      });
    },
    [email],
  );

  function begin(chosenMode: TestMode) {
    if (!pattern) return;
    const generated = generatePaper(pattern, { seed: newSeed(), mode: chosenMode });
    if (generated.questions.length === 0) return;
    const start = Date.now();
    timeRef.current = {};
    enteredAtRef.current = start;
    setPaper(generated);
    setAnswers({});
    setMarked([]);
    setIndex(0);
    setStartedAt(start);
    setAutoSubmitted(false);
    setPhase("running");
    persist({}, [], generated, start);
  }

  function resume() {
    if (!pattern || !email) return;
    const saved = loadInProgress(email, pattern.id);
    if (!saved) return;

    // Same seed + same bank reproduces the same paper. If the bank has changed
    // underneath the attempt, keep the regenerated paper and drop answers that
    // no longer belong to it rather than showing a mismatched review.
    const regenerated = generatePaper(pattern, { seed: saved.seed, mode: saved.mode });
    const ids = new Set(regenerated.questions.map((q) => q.id));
    const kept: AnswerMap = {};
    for (const [id, choice] of Object.entries(saved.answers)) {
      if (ids.has(id)) kept[id] = choice;
    }

    timeRef.current = saved.timePerQuestion ?? {};
    enteredAtRef.current = Date.now();
    setPaper(regenerated);
    setAnswers(kept);
    setMarked(saved.markedForReview.filter((id) => ids.has(id)));
    setIndex(0);
    setStartedAt(new Date(saved.startedAt).getTime());
    setMode(saved.mode);
    setResumable(null);
    setPhase("running");
  }

  const submit = useCallback(
    (auto: boolean) => {
      if (!paper || !pattern) return;
      commitTime(paper.questions[index]?.id);

      const result = scoreQuestions(paper.questions, answers, pattern);
      const spent = Math.round((Date.now() - startedAt) / 1000);

      setTimeSpentMap({ ...timeRef.current });
      setScore(result);
      setAutoSubmitted(auto);
      setConfirming(false);
      setPhase("done");

      if (email) {
        saveAttempt(email, {
          id: `${paper.patternId}-${paper.seed}-${Date.now()}`,
          patternId: paper.patternId,
          mode: paper.mode,
          seed: paper.seed,
          submittedAt: new Date().toISOString(),
          durationMinutes: paper.durationMinutes,
          timeSpentSeconds: Math.min(spent, paper.durationMinutes * 60),
          autoSubmitted: auto,
          answers,
          questionIds: paper.questions.map((q) => q.id),
          score: result,
        });
        clearInProgress(email, paper.patternId);
      }
    },
    [answers, commitTime, email, index, paper, pattern, startedAt],
  );

  const handleExpire = useCallback(() => submit(true), [submit]);

  if (!pattern) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center bg-zinc-50 px-6">
        <p className="text-sm text-zinc-600">Test paper not found.</p>
        <Link href="/mock-tests" className="mt-3 text-sm font-semibold text-emerald-700">
          ← All mock tests
        </Link>
      </main>
    );
  }

  // ---------------------------------------------------------------- intro --
  if (phase === "intro") {
    const preview = generatePaper(pattern, { seed: 0, mode });
    const available = preview.questions.length;

    return (
      <main className="flex-1 bg-zinc-50">
        <div className="max-w-md mx-auto px-5 py-8 pb-16">
          <Link href="/mock-tests" className="text-xs font-semibold text-emerald-700">
            ← All mock tests
          </Link>
          <h1 className="mt-2 text-xl font-bold leading-snug text-emerald-950">
            {pattern.exam}
          </h1>
          <p className="text-sm font-semibold text-zinc-700">{pattern.paper_name}</p>

          <dl className="mt-4 grid grid-cols-2 gap-2">
            {[
              ["Questions", `${preview.questions.length}`],
              ["Duration", `${preview.durationMinutes} min`],
              ["Marks per correct", `+${pattern.marks_per_correct}`],
              ["Per wrong answer", `−${pattern.negative_marks_per_wrong}`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-zinc-200 bg-white p-3">
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                  {label}
                </dt>
                <dd className="mt-0.5 text-sm font-bold text-zinc-900">{value}</dd>
              </div>
            ))}
          </dl>

          {preview.scaled && available > 0 && (
            <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
              The bank cannot yet fill the official {pattern.total_questions}-question paper,
              so this runs as a scaled mock: {available} questions in{" "}
              {preview.durationMinutes} minutes. The subject mix and the marking scheme stay
              exactly as published — only the length is reduced.
            </p>
          )}

          {available === 0 ? (
            <p className="mt-4 rounded-lg border border-zinc-200 bg-white px-3 py-3 text-xs leading-relaxed text-zinc-500">
              {mode === "pyq"
                ? "There are no verified previous-year questions for this paper yet, so PYQ practice cannot start. Authored questions are never relabelled as past papers to fill this mode."
                : "No questions are available for this paper yet."}
            </p>
          ) : resumable ? (
            <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 p-4">
              <p className="text-xs font-semibold text-emerald-900">
                You have a test in progress
              </p>
              <p className="mt-1 text-[11px] text-emerald-800">
                {formatClock(resumable.seconds)} remaining — the clock kept running.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={resume}
                  className="flex-1 rounded-lg bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white"
                >
                  Resume
                </button>
                <button
                  onClick={() => {
                    if (email) clearInProgress(email, pattern.id);
                    setResumable(null);
                  }}
                  className="rounded-lg border border-emerald-300 bg-white px-4 py-2.5 text-xs font-bold text-emerald-800"
                >
                  Discard
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => begin(mode)}
              className="mt-4 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white active:scale-[0.99] transition"
            >
              Start {mode === "pyq" ? "PYQ practice" : "test"} →
            </button>
          )}

          {!email && (
            <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
              You can take the test without logging in, but the attempt and your weak-area
              breakdown will not be saved.{" "}
              <Link href="/login" className="font-semibold text-emerald-700">
                Log in
              </Link>
            </p>
          )}

          <div className="mt-6 rounded-lg border border-zinc-200 bg-white p-3 text-[10px] leading-relaxed text-zinc-400">
            <p className="font-semibold text-zinc-500">Pattern source</p>
            <a
              href={pattern.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-zinc-500"
            >
              {new URL(pattern.source_url).hostname}
            </a>
            <span className="mt-1 block">{pattern.source_section}</span>
            <span className="mt-1 block">Last verified {pattern.last_verified}.</span>
            <span className="mt-1 block">{pattern.marks_derivation}</span>
            {pattern.sections.some((s) => s.split_basis === "derived_from_syllabus") && (
              <span className="mt-1 block text-amber-600/90">
                ⚠ The conducting body does not publish a subject-wise question split for
                every section of this paper. Where it does not, questions are apportioned in
                proportion to the official syllabus rather than to an invented distribution.
              </span>
            )}
          </div>
        </div>
      </main>
    );
  }

  // -------------------------------------------------------------- running --
  if (phase === "running" && paper && current) {
    const deadline = startedAt + paper.durationMinutes * 60 * 1000;
    const answered = Object.keys(answers).length;

    function goTo(nextIndex: number) {
      if (!paper) return;
      commitTime(paper.questions[index]?.id);
      setIndex(Math.max(0, Math.min(paper.questions.length - 1, nextIndex)));
      setShowPalette(false);
    }

    function choose(optionIndex: number) {
      if (!paper) return;
      const next = { ...answers, [current!.id]: optionIndex };
      setAnswers(next);
      persist(next, marked, paper, startedAt);
    }

    function clearResponse() {
      if (!paper) return;
      const next = { ...answers };
      delete next[current!.id];
      setAnswers(next);
      persist(next, marked, paper, startedAt);
    }

    function toggleMark() {
      if (!paper) return;
      const next = marked.includes(current!.id)
        ? marked.filter((id) => id !== current!.id)
        : [...marked, current!.id];
      setMarked(next);
      persist(answers, next, paper, startedAt);
    }

    return (
      <main className="flex-1 bg-zinc-50">
        <div className="max-w-md mx-auto px-5 py-5 pb-16">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold text-zinc-500">
                {pattern.paper_name}
              </p>
              <p className="truncate text-[10px] text-zinc-400">{current.section}</p>
            </div>
            <Timer deadline={deadline} onExpire={handleExpire} />
          </div>

          <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-500">
            <span>
              Question {index + 1} of {paper.questions.length}
            </span>
            <button
              onClick={() => setShowPalette((v) => !v)}
              className="font-semibold text-emerald-700"
            >
              {answered} answered · {showPalette ? "Hide" : "Show"} palette
            </button>
          </div>

          {showPalette && (
            <div className="mt-2 rounded-xl border border-zinc-200 bg-white p-3">
              <div className="grid grid-cols-8 gap-1.5">
                {paper.questions.map((q, i) => {
                  const isAnswered = answers[q.id] !== undefined;
                  const isMarked = marked.includes(q.id);
                  return (
                    <button
                      key={q.id}
                      onClick={() => goTo(i)}
                      className={`h-8 rounded text-[10px] font-bold ${
                        i === index
                          ? "ring-2 ring-emerald-700 "
                          : ""
                      }${
                        isMarked
                          ? "bg-amber-400 text-amber-950"
                          : isAnswered
                            ? "bg-emerald-700 text-white"
                            : "bg-zinc-100 text-zinc-500"
                      }`}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[10px] text-zinc-400">
                Green = answered · Amber = marked for review · Grey = not visited
              </p>
            </div>
          )}

          <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-4">
            {/* The question's own topic, never the quota it was drawn for —
                the two can differ when the bank has no dedicated item for a
                subject, and a wrong heading is worse than none. */}
            <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
              {current.topic}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-zinc-900">{current.question}</p>

            <div className="mt-4 space-y-2">
              {current.options.map((option, i) => {
                const selected = answers[current.id] === i;
                return (
                  <button
                    key={i}
                    onClick={() => choose(i)}
                    className={`flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left text-[13px] leading-snug transition ${
                      selected
                        ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                        : "border-zinc-200 bg-white text-zinc-700"
                    }`}
                  >
                    <span
                      className={`mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        selected ? "bg-emerald-700 text-white" : "bg-zinc-100 text-zinc-500"
                      }`}
                    >
                      {OPTION_LABELS[i]}
                    </span>
                    <span>{option}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex gap-2">
              <button
                onClick={clearResponse}
                disabled={answers[current.id] === undefined}
                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-[11px] font-semibold text-zinc-600 disabled:opacity-40"
              >
                Clear
              </button>
              <button
                onClick={toggleMark}
                className={`rounded-lg border px-3 py-1.5 text-[11px] font-semibold ${
                  marked.includes(current.id)
                    ? "border-amber-400 bg-amber-50 text-amber-800"
                    : "border-zinc-300 text-zinc-600"
                }`}
              >
                {marked.includes(current.id) ? "★ Marked" : "☆ Mark for review"}
              </button>
            </div>
          </div>

          <div className="mt-3 flex gap-2">
            <button
              onClick={() => goTo(index - 1)}
              disabled={index === 0}
              className="flex-1 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-xs font-bold text-zinc-700 disabled:opacity-40"
            >
              ← Previous
            </button>
            {index === paper.questions.length - 1 ? (
              <button
                onClick={() => setConfirming(true)}
                className="flex-1 rounded-lg bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white"
              >
                Submit
              </button>
            ) : (
              <button
                onClick={() => goTo(index + 1)}
                className="flex-1 rounded-lg bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white"
              >
                Next →
              </button>
            )}
          </div>

          <button
            onClick={() => setConfirming(true)}
            className="mt-3 w-full text-center text-[11px] font-semibold text-zinc-400"
          >
            End test and see result
          </button>

          {confirming && (
            <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
              <p className="text-xs font-semibold text-amber-900">Submit this paper?</p>
              <p className="mt-1 text-[11px] leading-relaxed text-amber-800">
                {answered} of {paper.questions.length} answered.{" "}
                {paper.questions.length - answered} unattempted question
                {paper.questions.length - answered === 1 ? "" : "s"} — these carry no
                penalty, but wrong answers cost {pattern.negative_marks_per_wrong} mark
                {pattern.negative_marks_per_wrong === 1 ? "" : "s"} each.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => submit(false)}
                  className="flex-1 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-bold text-white"
                >
                  Submit now
                </button>
                <button
                  onClick={() => setConfirming(false)}
                  className="rounded-lg border border-amber-300 bg-white px-4 py-2 text-xs font-bold text-amber-800"
                >
                  Keep going
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    );
  }

  // ----------------------------------------------------------------- done --
  if (phase === "done" && paper && score) {
    return (
      <ResultView
        pattern={pattern}
        paper={paper}
        answers={answers}
        score={score}
        autoSubmitted={autoSubmitted}
        timePerQuestion={timeSpentMap}
        onRetake={() => {
          setPhase("intro");
          setPaper(null);
          setScore(null);
        }}
      />
    );
  }

  return null;
}

function ResultView({
  pattern,
  paper,
  answers,
  score,
  autoSubmitted,
  timePerQuestion,
  onRetake,
}: {
  pattern: ExamPattern;
  paper: GeneratedPaper;
  answers: AnswerMap;
  score: ScoreResult;
  autoSubmitted: boolean;
  timePerQuestion: Record<string, number>;
  onRetake: () => void;
}) {
  const [showReview, setShowReview] = useState(false);
  const sections = paperSections(paper);

  return (
    <main className="flex-1 bg-zinc-50">
      <div className="max-w-md mx-auto px-5 py-8 pb-16">
        <Link href="/mock-tests" className="text-xs font-semibold text-emerald-700">
          ← All mock tests
        </Link>
        <h1 className="mt-2 text-xl font-bold text-emerald-950">Result</h1>
        <p className="text-xs text-zinc-500">
          {pattern.exam} · {pattern.paper_name}
        </p>

        {autoSubmitted && (
          <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
            ⏱ Time expired — the paper was submitted automatically.
          </p>
        )}

        <div className="mt-4 rounded-xl bg-emerald-900 p-5 text-emerald-50">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
            Net score
          </p>
          <p className="mt-1 text-3xl font-bold">
            {score.marks}
            <span className="text-base font-medium text-emerald-300"> / {score.maxMarks}</span>
          </p>
          <p className="mt-1 text-xs text-emerald-200">{score.percent}%</p>

          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[
              ["Correct", score.correct, "text-emerald-300"],
              ["Wrong", score.wrong, "text-red-300"],
              ["Skipped", score.unattempted, "text-emerald-200/70"],
            ].map(([label, value, cls]) => (
              <div key={label as string} className="rounded-lg bg-emerald-800/60 py-2">
                <p className={`text-lg font-bold ${cls}`}>{value as number}</p>
                <p className="text-[10px] text-emerald-200">{label as string}</p>
              </div>
            ))}
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-emerald-200">
            {score.correct} × {pattern.marks_per_correct} ={" "}
            {Math.round(score.correct * pattern.marks_per_correct * 100) / 100} marks, less{" "}
            {score.wrong} × {pattern.negative_marks_per_wrong} = {score.negativeMarks} for
            wrong answers. Unattempted questions carry no penalty.
          </p>
        </div>

        {paper.scaled && (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
            This was a scaled mock ({paper.questions.length} of{" "}
            {pattern.total_questions} questions), so the score is out of{" "}
            {score.maxMarks}, not the full {pattern.total_marks}.
          </p>
        )}

        <section className="mt-6">
          <h2 className="text-sm font-bold text-emerald-900">Subject-wise</h2>
          <div className="mt-2 space-y-2">
            {score.bySubject.map((s) => (
              <div key={s.key} className="rounded-lg border border-zinc-200 bg-white p-3">
                <div className="flex items-baseline justify-between">
                  <p className="text-xs font-semibold text-zinc-800">{s.label}</p>
                  <p className="text-[11px] text-zinc-500">
                    {s.correct}/{s.total} · {s.accuracy}% accuracy
                  </p>
                </div>
                <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className="h-full bg-emerald-600"
                    style={{ width: `${(s.correct / s.total) * 100}%` }}
                  />
                  <div
                    className="h-full bg-red-400"
                    style={{ width: `${(s.wrong / s.total) * 100}%` }}
                  />
                </div>
                <p className="mt-1 text-[10px] text-zinc-400">
                  {s.wrong} wrong · {s.unattempted} skipped · {s.marks} marks
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-6">
          <h2 className="text-sm font-bold text-emerald-900">Weak areas</h2>
          {score.weakTopics.length === 0 ? (
            <p className="mt-2 rounded-lg border border-zinc-200 bg-white p-3 text-[11px] leading-relaxed text-zinc-500">
              No topic fell below the threshold with enough questions to judge. Topics with
              fewer than three questions in this paper are not flagged — one unlucky guess
              is not a weakness.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {score.weakTopics.slice(0, 8).map((t) => (
                <li
                  key={`${t.subject}|${t.topic}`}
                  className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2"
                >
                  <span className="text-[11px] font-semibold text-red-900">{t.topic}</span>
                  <span className="text-[11px] text-red-700">
                    {t.correct}/{t.correct + t.wrong} · {t.accuracy}%
                  </span>
                </li>
              ))}
            </ul>
          )}

          {score.weakTopics.length > 0 && (
            <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-[11px] font-bold text-emerald-900">Work on these next</p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-emerald-800/80">
                Grouped by subject — study material for every weak topic above.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[...new Set(score.weakTopics.map((t) => t.subject))].map((subject) => (
                  <Link
                    key={subject}
                    href={`/resources?tag=${subject}`}
                    className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700"
                  >
                    📖 {TAG_LABELS[subject] ?? subject}
                  </Link>
                ))}
                {pattern.syllabus_ids[0] && (
                  <Link
                    href={`/syllabus/${pattern.syllabus_ids[0]}`}
                    className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700"
                  >
                    📚 Syllabus
                  </Link>
                )}
              </div>
            </div>
          )}
        </section>

        {sections.length > 1 && (
          <p className="mt-4 text-[10px] text-zinc-400">
            Sections served: {sections.map((s) => `${s.name} (${s.count})`).join(" · ")}
          </p>
        )}

        <button
          onClick={() => setShowReview((v) => !v)}
          className="mt-6 w-full rounded-lg border border-emerald-300 bg-white px-4 py-2.5 text-xs font-bold text-emerald-800"
        >
          {showReview ? "Hide" : "Review"} all {paper.questions.length} questions
        </button>

        {showReview && (
          <div className="mt-3 space-y-3">
            {paper.questions.map((q, i) => {
              const outcome = outcomeOf(q, answers);
              const given = answers[q.id];
              const spent = timePerQuestion[q.id] ?? 0;
              return (
                <div
                  key={q.id}
                  className={`rounded-xl border bg-white p-3 ${
                    outcome === "correct"
                      ? "border-emerald-300"
                      : outcome === "wrong"
                        ? "border-red-300"
                        : "border-zinc-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[10px] font-bold text-zinc-400">
                      Q{i + 1} · {q.topic}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        outcome === "correct"
                          ? "bg-emerald-100 text-emerald-700"
                          : outcome === "wrong"
                            ? "bg-red-100 text-red-700"
                            : "bg-zinc-100 text-zinc-500"
                      }`}
                    >
                      {outcome === "correct"
                        ? "✓ Correct"
                        : outcome === "wrong"
                          ? "✗ Wrong"
                          : "Skipped"}
                    </span>
                  </div>

                  <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-900">
                    {q.question}
                  </p>

                  <ul className="mt-2 space-y-1">
                    {q.options.map((option, oi) => {
                      const isCorrect = oi === q.correct_answer;
                      const isGiven = oi === given;
                      return (
                        <li
                          key={oi}
                          className={`rounded px-2 py-1 text-[12px] leading-snug ${
                            isCorrect
                              ? "bg-emerald-50 font-semibold text-emerald-900"
                              : isGiven
                                ? "bg-red-50 text-red-800 line-through"
                                : "text-zinc-500"
                          }`}
                        >
                          {OPTION_LABELS[oi]}. {option}
                          {isCorrect && " ✓"}
                          {isGiven && !isCorrect && " ← your answer"}
                        </li>
                      );
                    })}
                  </ul>

                  <p className="mt-2 rounded bg-zinc-50 px-2 py-1.5 text-[11px] leading-relaxed text-zinc-600">
                    {q.explanation}
                  </p>
                  <p className="mt-1 text-[10px] text-zinc-400">
                    {spent > 0 ? `${formatClock(spent)} spent · ` : ""}
                    {q.origin === "pyq" && q.year ? `Previous year (${q.year})` : "Authored practice question"}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-6 flex gap-2">
          <button
            onClick={onRetake}
            className="flex-1 rounded-lg bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white"
          >
            Take again
          </button>
          <Link
            href="/mock-tests"
            className="flex-1 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-center text-xs font-bold text-zinc-700"
          >
            All tests
          </Link>
        </div>

        <Link
          href="/dashboard"
          className="mt-2 block rounded-lg border border-emerald-300 bg-white px-4 py-2.5 text-center text-xs font-bold text-emerald-800"
        >
          📊 See this in my progress dashboard
        </Link>
      </div>
    </main>
  );
}
