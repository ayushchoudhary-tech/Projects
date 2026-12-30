"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getCurrentUser } from "@/modules/auth/storage";
import { isPiqReadyForInterview, personalisedQuestions, piqCompleteness } from "@/modules/ssb/piq";
import { answeredCount, MAX_QUESTIONS } from "@/modules/ssb/interview";
import { loadSession, markComplete, saveSession } from "@/modules/ssb/session";
import type { InterviewMessage, SsbSession } from "@/modules/ssb/types";

export default function InterviewPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [session, setSession] = useState<SsbSession | null>(null);
  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [source, setSource] = useState<"model" | "scripted">("scripted");
  const [notice, setNotice] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const user = getCurrentUser();
    if (!user) return;
    setEmail(user.email);
    const loaded = loadSession(user.email);
    setSession(loaded);
    if (loaded?.interview?.messages.length) {
      setMessages(loaded.interview.messages);
      setStarted(true);
      setSource(loaded.interview.source);
      setFinished(loaded.interview.finished);
    }
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  async function ask(history: InterviewMessage[]) {
    if (!session) return;
    setBusy(true);
    try {
      const res = await fetch("/api/ssb-interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ piq: session.piq, messages: history }),
      });
      const data = (await res.json()) as {
        question: string | null;
        source: "model" | "scripted";
        finished: boolean;
        notice?: string;
      };
      setSource(data.source);
      setNotice(data.notice ?? null);

      if (!data.question) {
        setFinished(true);
        setMessages(history);
        return;
      }
      setMessages([
        ...history,
        { role: "interviewer", content: data.question, at: new Date().toISOString() },
      ]);
    } catch {
      setNotice("Could not reach the interviewer. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function begin() {
    setStarted(true);
    void ask([]);
  }

  function submitAnswer() {
    if (!answer.trim()) return;
    const history: InterviewMessage[] = [
      ...messages,
      { role: "candidate", content: answer.trim(), at: new Date().toISOString() },
    ];
    setMessages(history);
    setAnswer("");
    void ask(history);
  }

  function endInterview() {
    if (!email || !session) return;
    const next = markComplete(
      { ...session, interview: { messages, source, finished: true } },
      "interview",
    );
    setSession(saveSession(email, next));
    setFinished(true);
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

  const piqReady = isPiqReadyForInterview(session.piq);
  const completeness = piqCompleteness(session.piq);
  const hooks = personalisedQuestions(session.piq).length;
  const answered = answeredCount(messages);

  return (
    <main className="flex-1 bg-zinc-50">
      <div className="mx-auto max-w-md px-5 py-6 pb-16">
        <Link href="/ssb" className="text-xs font-semibold text-emerald-700">
          ← SSB Mock
        </Link>

        {!started ? (
          <>
            <h1 className="mt-2 text-xl font-bold text-emerald-950">Personal Interview</h1>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              A real interviewing officer has read your PIQ before you sit down, and most of what
              they ask comes straight out of it. This mock does the same.
            </p>

            {!piqReady ? (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-[11px] font-bold text-amber-900">Fill in your PIQ first</p>
                <p className="mt-1 text-[11px] leading-relaxed text-amber-800">
                  It is {completeness.percent}% complete. Missing:{" "}
                  {completeness.missingRequired.map((f) => f.label).join(", ")}. Without it the
                  interview cannot be about you, which defeats the purpose.
                </p>
                <Link
                  href="/ssb/piq"
                  className="mt-3 block rounded-lg bg-emerald-800 px-4 py-2.5 text-center text-xs font-bold text-white"
                >
                  Go to PIQ →
                </Link>
              </div>
            ) : (
              <>
                <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
                  <p className="text-[12px] font-semibold text-zinc-800">
                    {hooks} questions are waiting from your own PIQ
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                    Answer out loud as well as typing, if you can — the real thing is spoken, and
                    hearing yourself is half the rehearsal.
                  </p>
                </div>
                <button
                  onClick={begin}
                  className="mt-4 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white"
                >
                  Begin interview →
                </button>
              </>
            )}
          </>
        ) : (
          <>
            <div className="mt-2 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-zinc-500">Personal Interview</p>
                <p className="text-[10px] text-zinc-400">
                  {answered} of about {MAX_QUESTIONS} answered
                </p>
              </div>
              <span className="rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-zinc-500">
                {source === "model" ? "Adaptive interviewer" : "Built-in interviewer"}
              </span>
            </div>

            {notice && (
              <p className="mt-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[10px] leading-relaxed text-zinc-500">
                {notice}
              </p>
            )}

            <div className="mt-3 space-y-3">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={
                    m.role === "interviewer"
                      ? "rounded-xl rounded-tl-sm border border-zinc-200 bg-white p-3"
                      : "ml-6 rounded-xl rounded-tr-sm bg-emerald-800 p-3 text-emerald-50"
                  }
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wide opacity-60">
                    {m.role === "interviewer" ? "Interviewing Officer" : "You"}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed">
                    {m.content}
                  </p>
                </div>
              ))}
              {busy && (
                <p className="text-[11px] italic text-zinc-400">The officer is considering…</p>
              )}
              <div ref={bottomRef} />
            </div>

            {!finished ? (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitAnswer();
                  }}
                  className="mt-4"
                >
                  <textarea
                    rows={4}
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    disabled={busy}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[13px] leading-relaxed text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:opacity-60"
                    placeholder="Answer as you would out loud."
                  />
                  <button
                    type="submit"
                    disabled={busy || !answer.trim()}
                    className="mt-2 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white disabled:opacity-40"
                  >
                    Answer →
                  </button>
                </form>
                <button
                  onClick={endInterview}
                  className="mt-3 w-full text-center text-[11px] font-semibold text-zinc-400"
                >
                  End the interview here
                </button>
              </>
            ) : (
              <>
                <p className="mt-4 rounded-lg border border-zinc-200 bg-white px-3 py-3 text-[11px] leading-relaxed text-zinc-500">
                  Interview over. You will get no verdict here, and you would get none at a real
                  board either — the interviewing officer takes their assessment to the
                  conference, and nobody tells you how it went.
                </p>
                <button
                  onClick={endInterview}
                  className="mt-3 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white"
                >
                  Save and continue →
                </button>
                <Link
                  href="/ssb/conference"
                  className="mt-2 block rounded-lg border border-zinc-300 bg-white px-4 py-3 text-center text-sm font-bold text-zinc-700"
                >
                  Go to the conference
                </Link>
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
