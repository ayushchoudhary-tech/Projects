"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import StageTimer from "@/components/ssb/StageTimer";
import TatPlate from "@/components/ssb/TatPlate";
import { getCurrentUser } from "@/modules/auth/storage";
import { getTest } from "@/modules/ssb/process";
import { buildSrtSet, buildTatSet, buildWatSet, getSelfDescriptionPrompts } from "@/modules/ssb/psych";
import { loadSession, markComplete, saveSession } from "@/modules/ssb/session";
import type {
  PsychologyResult,
  SelfDescriptionResponse,
  SrtResponse,
  SsbSession,
  TatStory,
  WatResponse,
} from "@/modules/ssb/types";

type Phase = "intro" | "tat-view" | "tat-write" | "wat" | "srt" | "sd" | "done";

const textareaCls =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[13px] leading-relaxed text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-600";

export default function PsychologyPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [session, setSession] = useState<SsbSession | null>(null);
  const [phase, setPhase] = useState<Phase>("intro");
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));

  const plates = useMemo(() => buildTatSet(), []);
  const words = useMemo(() => buildWatSet(seed), [seed]);
  const situations = useMemo(() => buildSrtSet(seed), [seed]);
  const sdPrompts = getSelfDescriptionPrompts();

  const tatTest = getTest("tat");
  const watTest = getTest("wat");
  const srtTest = getTest("srt");
  const sdTest = getTest("self-description");

  // TAT
  const [plateIndex, setPlateIndex] = useState(0);
  const [tatStory, setTatStory] = useState("");
  const [tatStories, setTatStories] = useState<TatStory[]>([]);
  const [tatStart, setTatStart] = useState(0);

  // WAT
  const [wordIndex, setWordIndex] = useState(0);
  const [watInput, setWatInput] = useState("");
  const [watResponses, setWatResponses] = useState<WatResponse[]>([]);

  // SRT
  const [srtIndex, setSrtIndex] = useState(0);
  const [srtInputs, setSrtInputs] = useState<Record<number, string>>({});

  // SD
  const [sdInputs, setSdInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    const user = getCurrentUser();
    if (!user) return;
    setEmail(user.email);
    setSession(loadSession(user.email));
  }, []);

  const plate = plates[plateIndex];
  const currentWord = words[wordIndex];

  const commitTat = useCallback(
    (timeUp: boolean) => {
      const entry: TatStory = {
        plateId: plates[plateIndex].id,
        story: tatStory,
        timeUp,
        seconds: Math.round((Date.now() - tatStart) / 1000),
      };
      const next = [...tatStories, entry];
      setTatStories(next);
      setTatStory("");
      if (plateIndex + 1 < plates.length) {
        setPlateIndex(plateIndex + 1);
        setPhase("tat-view");
      } else {
        setPhase("wat");
      }
    },
    [plateIndex, plates, tatStart, tatStories, tatStory],
  );

  const commitWat = useCallback(
    (timeUp: boolean) => {
      const entry: WatResponse = { word: words[wordIndex], response: watInput, timeUp };
      setWatResponses((prev) => [...prev, entry]);
      setWatInput("");
      if (wordIndex + 1 < words.length) setWordIndex(wordIndex + 1);
      else setPhase("srt");
    },
    [watInput, wordIndex, words],
  );

  function finishPsychology() {
    if (!email || !session) return;
    const srt: SrtResponse[] = situations.map((situation, index) => ({
      index,
      situation,
      response: srtInputs[index] ?? "",
    }));
    const selfDescription: SelfDescriptionResponse[] = sdPrompts.map((p) => ({
      promptId: p.id,
      response: sdInputs[p.id] ?? "",
    }));
    const psychology: PsychologyResult = { tat: tatStories, wat: watResponses, srt, selfDescription };
    const next = markComplete({ ...session, psychology }, "psychology");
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

        {phase === "intro" && (
          <>
            <h1 className="mt-2 text-xl font-bold text-emerald-950">Day 2 — Psychology</h1>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              Four written tests in one sitting, in the order a psychologist administers them.
              They are timed tightly on purpose: the tests are designed to catch your first
              response, not your considered one.
            </p>

            <div className="mt-4 space-y-2">
              {[tatTest, watTest, srtTest, sdTest].map((test) =>
                test ? (
                  <div key={test.id} className="rounded-xl border border-zinc-200 bg-white p-3">
                    <h2 className="text-[13px] font-bold text-zinc-900">{test.name}</h2>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">
                      {test.description}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-emerald-800">
                      {test.id === "tat" && `${plates.length} slides · 30s view, 4 min each`}
                      {test.id === "wat" && `${words.length} words · 15 seconds each`}
                      {test.id === "srt" && `${situations.length} situations · 30 minutes total`}
                      {test.id === "self-description" && `${sdPrompts.length} prompts · 15 minutes`}
                    </p>
                  </div>
                ) : null,
              )}
            </div>

            <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] leading-relaxed text-amber-800">
              ⚠ Every timing above follows widely-reported convention. The Services publish the
              names of these tests but not their stopwatch, so treat these as rehearsal settings.
            </p>

            <button
              onClick={() => {
                setTatStart(Date.now());
                setPhase("tat-view");
              }}
              className="mt-4 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white"
            >
              Begin psychology tests →
            </button>
          </>
        )}

        {phase === "tat-view" && plate && (
          <>
            <div className="mt-2 flex items-center justify-between">
              <p className="text-[11px] font-semibold text-zinc-500">
                TAT — slide {plateIndex + 1} of {plates.length}
              </p>
              <StageTimer
                key={`view-${plateIndex}`}
                seconds={tatTest?.timing.view_seconds ?? 30}
                onExpire={() => {
                  setTatStart(Date.now());
                  setPhase("tat-write");
                }}
                label="View"
              />
            </div>
            <div className="mt-3">
              <TatPlate scene={plate.scene} alt={plate.alt} blank={plate.blank} />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
              {plate.blank
                ? "The last slide is blank. Imagine your own picture, then write its story."
                : "Take in the scene. The slide goes away when the timer runs out."}
            </p>
          </>
        )}

        {phase === "tat-write" && (
          <>
            <div className="mt-2 flex items-center justify-between">
              <p className="text-[11px] font-semibold text-zinc-500">
                TAT — story {plateIndex + 1} of {plates.length}
              </p>
              <StageTimer
                key={`write-${plateIndex}`}
                seconds={tatTest?.timing.write_seconds ?? 240}
                onExpire={() => commitTat(true)}
                label="Write"
              />
            </div>
            <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-4">
              <textarea
                autoFocus
                rows={11}
                value={tatStory}
                onChange={(e) => setTatStory(e.target.value)}
                className={textareaCls}
                placeholder="What led up to this, what is happening, and how it ends."
              />
              <p className="mt-1 text-right text-[10px] text-zinc-400">
                {tatStory.trim().split(/\s+/).filter(Boolean).length} words
              </p>
            </div>
            <button
              onClick={() => commitTat(false)}
              className="mt-3 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white"
            >
              {plateIndex + 1 < plates.length ? "Next slide →" : "Finish TAT →"}
            </button>
          </>
        )}

        {phase === "wat" && currentWord && (
          <>
            <div className="mt-2 flex items-center justify-between">
              <p className="text-[11px] font-semibold text-zinc-500">
                WAT — word {wordIndex + 1} of {words.length}
              </p>
              <StageTimer
                key={`wat-${wordIndex}`}
                seconds={watTest?.timing.per_item_seconds ?? 15}
                onExpire={() => commitWat(true)}
                label="Left"
              />
            </div>

            <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-6 text-center">
              <p className="text-2xl font-bold tracking-wide text-emerald-950">{currentWord}</p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitWat(false);
              }}
            >
              <input
                autoFocus
                key={`input-${wordIndex}`}
                value={watInput}
                onChange={(e) => setWatInput(e.target.value)}
                className="mt-3 w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-[15px] text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                placeholder="First sentence that comes to mind"
              />
              <button
                type="submit"
                className="mt-3 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white"
              >
                Next word →
              </button>
            </form>
            <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
              Write the first thing that comes. The clock moves on by itself — a blank is a
              response too, and blanks are counted.
            </p>
          </>
        )}

        {phase === "srt" && (
          <>
            <div className="mt-2 flex items-center justify-between">
              <p className="text-[11px] font-semibold text-zinc-500">
                SRT — situation {srtIndex + 1} of {situations.length}
              </p>
              <StageTimer
                seconds={srtTest?.timing.total_seconds ?? 1800}
                onExpire={() => setPhase("sd")}
                label="Left"
              />
            </div>

            <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-4">
              <p className="text-[13px] leading-relaxed text-zinc-900">
                {situations[srtIndex]}
              </p>
              <textarea
                autoFocus
                rows={3}
                value={srtInputs[srtIndex] ?? ""}
                onChange={(e) =>
                  setSrtInputs((prev) => ({ ...prev, [srtIndex]: e.target.value }))
                }
                className={textareaCls}
                placeholder="…what he did next."
              />
            </div>

            <div className="mt-3 flex gap-2">
              <button
                onClick={() => setSrtIndex((i) => Math.max(0, i - 1))}
                disabled={srtIndex === 0}
                className="flex-1 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-xs font-bold text-zinc-700 disabled:opacity-40"
              >
                ← Previous
              </button>
              {srtIndex === situations.length - 1 ? (
                <button
                  onClick={() => setPhase("sd")}
                  className="flex-1 rounded-lg bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white"
                >
                  Finish SRT
                </button>
              ) : (
                <button
                  onClick={() => setSrtIndex((i) => i + 1)}
                  className="flex-1 rounded-lg bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white"
                >
                  Next →
                </button>
              )}
            </div>
            <p className="mt-2 text-center text-[11px] text-zinc-400">
              {Object.values(srtInputs).filter((v) => v.trim()).length} of {situations.length}{" "}
              answered
            </p>
            <button
              onClick={() => setPhase("sd")}
              className="mt-2 w-full text-center text-[11px] font-semibold text-zinc-400"
            >
              End SRT early
            </button>
          </>
        )}

        {phase === "sd" && (
          <>
            <div className="mt-2 flex items-center justify-between">
              <p className="text-[11px] font-semibold text-zinc-500">Self Description</p>
              <StageTimer
                seconds={sdTest?.timing.total_seconds ?? 900}
                onExpire={finishPsychology}
                label="Left"
              />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-zinc-500">
              Written honestly, this is the most useful thing you will write all day — the
              interviewing officer reads it before meeting you.
            </p>

            <div className="mt-3 space-y-3">
              {sdPrompts.map((p) => (
                <div key={p.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                  <label className="text-[12px] font-semibold text-zinc-700">{p.prompt}</label>
                  <p className="mt-0.5 text-[10px] text-zinc-400">{p.guidance}</p>
                  <textarea
                    rows={4}
                    value={sdInputs[p.id] ?? ""}
                    onChange={(e) => setSdInputs((prev) => ({ ...prev, [p.id]: e.target.value }))}
                    className={textareaCls}
                  />
                </div>
              ))}
            </div>

            <button
              onClick={finishPsychology}
              className="mt-4 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white"
            >
              Finish psychology →
            </button>
          </>
        )}

        {phase === "done" && (
          <>
            <h1 className="mt-2 text-xl font-bold text-emerald-950">Psychology complete</h1>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              {tatStories.length} TAT stories, {watResponses.filter((w) => w.response.trim()).length} of{" "}
              {watResponses.length} words answered, and{" "}
              {Object.values(srtInputs).filter((v) => v.trim()).length} situations attempted, saved
              to your rehearsal.
            </p>
            <p className="mt-3 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[11px] leading-relaxed text-zinc-500">
              Nothing here is interpreted for you. A psychologist reads these for patterns across
              all three tests, which is not something this app attempts — what it can tell you is
              how much you got down under the clock.
            </p>
            <Link
              href="/ssb/gto"
              className="mt-4 block rounded-lg bg-emerald-800 px-4 py-3 text-center text-sm font-bold text-white"
            >
              Continue to Days 3–4 — GTO →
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
