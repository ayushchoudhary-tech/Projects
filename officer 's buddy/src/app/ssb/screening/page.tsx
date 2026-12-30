"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import StageTimer from "@/components/ssb/StageTimer";
import TatPlate from "@/components/ssb/TatPlate";
import { getCurrentUser } from "@/modules/auth/storage";
import type { Question } from "@/modules/mock-test/types";
import { buildOirSet, buildPpdtPlate } from "@/modules/ssb/psych";
import { getTest } from "@/modules/ssb/process";
import { loadSession, markComplete, saveSession } from "@/modules/ssb/session";
import type { OirResult, PpdtResult, SsbSession } from "@/modules/ssb/types";

type Phase = "intro" | "oir" | "oir-done" | "ppdt-view" | "ppdt-write" | "ppdt-talk" | "done";

const OPTION_LABELS = ["A", "B", "C", "D"];
const textareaCls =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[13px] leading-relaxed text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-600";

export default function ScreeningPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [session, setSession] = useState<SsbSession | null>(null);
  const [phase, setPhase] = useState<Phase>("intro");
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));

  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const [oirResult, setOirResult] = useState<OirResult | null>(null);
  const [startedAt, setStartedAt] = useState(0);

  const [perception, setPerception] = useState("");
  const [story, setStory] = useState("");
  const [storyTimedOut, setStoryTimedOut] = useState(false);
  const [narrationDone, setNarrationDone] = useState(false);
  const [narrationNotes, setNarrationNotes] = useState("");
  const [discussionNotes, setDiscussionNotes] = useState("");

  useEffect(() => {
    const user = getCurrentUser();
    if (!user) return;
    setEmail(user.email);
    setSession(loadSession(user.email));
  }, []);

  const oirTest = getTest("oir");
  const ppdtTest = getTest("ppdt");
  const questions: Question[] = useMemo(() => buildOirSet(seed), [seed]);
  const plate = useMemo(() => buildPpdtPlate(seed), [seed]);
  const current = questions[index];

  const finishOir = useCallback(
    (timeUp: boolean) => {
      const responses = questions.map((q) => ({
        questionId: q.id,
        chosen: chosen[q.id] ?? null,
      }));
      const attempted = responses.filter((r) => r.chosen !== null).length;
      const correct = questions.filter((q) => chosen[q.id] === q.correct_answer).length;
      setOirResult({
        questionIds: questions.map((q) => q.id),
        responses,
        correct,
        attempted,
        total: questions.length,
        timeUp,
        seconds: Math.round((Date.now() - startedAt) / 1000),
      });
      setPhase("oir-done");
    },
    [chosen, questions, startedAt],
  );

  function finishScreening() {
    if (!email || !session || !oirResult) return;
    const ppdt: PpdtResult = {
      plateId: plate.id,
      perception,
      story,
      narrationDone,
      narrationNotes,
      discussionNotes,
      timeUp: storyTimedOut,
    };
    const next = markComplete({ ...session, oir: oirResult, ppdt }, "screening");
    setSession(saveSession(email, next));
    setPhase("done");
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

  return (
    <main className="flex-1 bg-zinc-50">
      <div className="mx-auto max-w-md px-5 py-6 pb-16">
        <Link href="/ssb" className="text-xs font-semibold text-emerald-700">
          ← SSB Mock
        </Link>

        {/* ------------------------------------------------------------ intro */}
        {phase === "intro" && (
          <>
            <h1 className="mt-2 text-xl font-bold text-emerald-950">Stage I — Screening</h1>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              Two tests, back to back, exactly as on day one: the Officer Intelligence Rating,
              then Picture Perception and Discussion. At a real centre, candidates who do not
              clear this go home the same afternoon.
            </p>

            <div className="mt-4 space-y-2">
              {[oirTest, ppdtTest].map((test) =>
                test ? (
                  <div key={test.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                    <h2 className="text-sm font-bold text-zinc-900">{test.name}</h2>
                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                      {test.description}
                    </p>
                    <p className="mt-1.5 text-[11px] font-semibold text-emerald-800">
                      {test.id === "oir"
                        ? `${questions.length} questions · ${Math.round((test.timing.total_seconds ?? 1800) / 60)} minutes`
                        : `${test.timing.view_seconds}s to view · ${Math.round((test.timing.write_seconds ?? 240) / 60)} min to write`}
                    </p>
                    {test.timing.provenance === "convention" && (
                      <p className="mt-1 text-[10px] leading-relaxed text-amber-600/90">
                        ⚠ {test.timing.convention_note}
                      </p>
                    )}
                  </div>
                ) : null,
              )}
            </div>

            {questions.length < (oirTest?.timing.items ?? 40) && (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
                The reasoning bank currently holds {questions.length} suitable questions, so this
                OIR runs short of the {oirTest?.timing.items} it is set to. It is not padded with
                repeats.
              </p>
            )}

            <button
              onClick={() => {
                setStartedAt(Date.now());
                setPhase("oir");
              }}
              className="mt-4 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white"
            >
              Start screening →
            </button>
          </>
        )}

        {/* -------------------------------------------------------------- OIR */}
        {phase === "oir" && current && (
          <>
            <div className="mt-2 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-zinc-500">Officer Intelligence Rating</p>
                <p className="text-[10px] text-zinc-400">
                  Question {index + 1} of {questions.length}
                </p>
              </div>
              <StageTimer
                seconds={oirTest?.timing.total_seconds ?? 1800}
                onExpire={() => finishOir(true)}
                label="Left"
              />
            </div>

            <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                {current.topic}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-zinc-900">{current.question}</p>
              <div className="mt-4 space-y-2">
                {current.options.map((option, i) => {
                  const selected = chosen[current.id] === i;
                  return (
                    <button
                      key={i}
                      onClick={() => setChosen((prev) => ({ ...prev, [current.id]: i }))}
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
            </div>

            <div className="mt-3 flex gap-2">
              <button
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
                disabled={index === 0}
                className="flex-1 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-xs font-bold text-zinc-700 disabled:opacity-40"
              >
                ← Previous
              </button>
              {index === questions.length - 1 ? (
                <button
                  onClick={() => finishOir(false)}
                  className="flex-1 rounded-lg bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white"
                >
                  Finish OIR
                </button>
              ) : (
                <button
                  onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="flex-1 rounded-lg bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white"
                >
                  Next →
                </button>
              )}
            </div>
          </>
        )}

        {/* --------------------------------------------------------- OIR done */}
        {phase === "oir-done" && oirResult && (
          <>
            <h1 className="mt-2 text-xl font-bold text-emerald-950">OIR complete</h1>
            <div className="mt-3 rounded-xl bg-emerald-900 p-4 text-emerald-50">
              <p className="text-2xl font-bold">
                {oirResult.correct}
                <span className="text-base font-medium text-emerald-300">
                  {" "}
                  / {oirResult.attempted} attempted
                </span>
              </p>
              <p className="mt-1 text-[11px] text-emerald-200">
                {oirResult.total - oirResult.attempted} left unattempted
                {oirResult.timeUp ? " — time ran out" : ""}. Real OIR scores are not published,
                so this is a raw count, not a rating.
              </p>
            </div>
            <button
              onClick={() => setPhase("ppdt-view")}
              className="mt-4 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white"
            >
              Continue to PPDT →
            </button>
          </>
        )}

        {/* ------------------------------------------------------- PPDT view */}
        {phase === "ppdt-view" && (
          <>
            <div className="mt-2 flex items-center justify-between">
              <p className="text-[11px] font-semibold text-zinc-500">PPDT — look at the picture</p>
              <StageTimer
                seconds={ppdtTest?.timing.view_seconds ?? 30}
                onExpire={() => setPhase("ppdt-write")}
                label="View"
              />
            </div>
            <div className="mt-3">
              <TatPlate scene={plate.scene} alt={plate.alt} blank={plate.blank} />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
              Fix the number of characters, their age, sex and mood, and what led to this moment.
              The picture disappears when the timer runs out.
            </p>
            <p className="mt-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[10px] leading-relaxed text-zinc-400">
              This is an abstract placeholder, not a real TAT plate — the Services do not publish
              theirs. What it shares with the real thing is being vague enough to carry any story.
            </p>
          </>
        )}

        {/* ------------------------------------------------------ PPDT write */}
        {phase === "ppdt-write" && (
          <>
            <div className="mt-2 flex items-center justify-between">
              <p className="text-[11px] font-semibold text-zinc-500">PPDT — write your story</p>
              <StageTimer
                seconds={ppdtTest?.timing.write_seconds ?? 240}
                onExpire={() => {
                  setStoryTimedOut(true);
                  setPhase("ppdt-talk");
                }}
                label="Write"
              />
            </div>

            <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-4">
              <label className="text-[12px] font-semibold text-zinc-700">
                What you saw (characters, mood, what led here)
              </label>
              <textarea
                rows={2}
                value={perception}
                onChange={(e) => setPerception(e.target.value)}
                className={textareaCls}
              />
              <label className="mt-3 block text-[12px] font-semibold text-zinc-700">
                Your story — what led up to it, what is happening, what follows
              </label>
              <textarea
                rows={9}
                value={story}
                onChange={(e) => setStory(e.target.value)}
                className={textareaCls}
                placeholder="Write continuously. Do not stop to correct yourself."
              />
              <p className="mt-1 text-right text-[10px] text-zinc-400">
                {story.trim().split(/\s+/).filter(Boolean).length} words
              </p>
            </div>

            <button
              onClick={() => setPhase("ppdt-talk")}
              className="mt-3 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white"
            >
              Done writing →
            </button>
          </>
        )}

        {/* ------------------------------------------------- PPDT narration/GD */}
        {phase === "ppdt-talk" && (
          <>
            <h1 className="mt-2 text-xl font-bold text-emerald-950">Narration and discussion</h1>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              At the centre you now narrate your story aloud in about a minute, then the group
              discusses and agrees a common story. An app cannot run that group — so do the
              narration out loud, to yourself or to someone else, and log it honestly.
            </p>

            {storyTimedOut && (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                Your writing time ran out. That happens at the board too — narrate what you have.
              </p>
            )}

            <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
              <p className="text-[12px] font-semibold text-zinc-700">Your story</p>
              <p className="mt-1 whitespace-pre-wrap text-[12px] leading-relaxed text-zinc-600">
                {story || <span className="text-zinc-400">Nothing written.</span>}
              </p>
            </div>

            <label className="mt-4 flex items-start gap-2.5 rounded-xl border border-zinc-200 bg-white p-4">
              <input
                type="checkbox"
                checked={narrationDone}
                onChange={(e) => setNarrationDone(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-700"
              />
              <span className="text-[12px] leading-snug text-zinc-700">
                I narrated the story out loud, timing myself for about a minute.
              </span>
            </label>

            <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-4">
              <label className="text-[12px] font-semibold text-zinc-700">
                How did the narration go? Where did you hesitate?
              </label>
              <textarea
                rows={3}
                value={narrationNotes}
                onChange={(e) => setNarrationNotes(e.target.value)}
                className={textareaCls}
              />
              <label className="mt-3 block text-[12px] font-semibold text-zinc-700">
                In a group discussion on this picture, what would you open with?
              </label>
              <textarea
                rows={3}
                value={discussionNotes}
                onChange={(e) => setDiscussionNotes(e.target.value)}
                className={textareaCls}
              />
            </div>

            <button
              onClick={finishScreening}
              className="mt-4 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white"
            >
              Finish screening →
            </button>
          </>
        )}

        {/* ------------------------------------------------------------- done */}
        {phase === "done" && (
          <>
            <h1 className="mt-2 text-xl font-bold text-emerald-950">Screening complete</h1>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              Saved to your rehearsal. Nothing here decides whether you would have been screened
              in — that call is made by assessors watching the narration and the discussion.
            </p>
            <Link
              href="/ssb/psychology"
              className="mt-4 block rounded-lg bg-emerald-800 px-4 py-3 text-center text-sm font-bold text-white"
            >
              Continue to Day 2 — Psychology →
            </Link>
            <Link
              href="/ssb"
              className="mt-2 block rounded-lg border border-zinc-300 bg-white px-4 py-3 text-center text-sm font-bold text-zinc-700"
            >
              Back to overview
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
