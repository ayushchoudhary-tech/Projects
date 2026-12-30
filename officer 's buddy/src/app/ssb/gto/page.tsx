"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getCurrentUser } from "@/modules/auth/storage";
import { getGtoTasks, GTO_CONVENTION_NOTE } from "@/modules/ssb/process";
import { loadSession, markComplete, saveSession } from "@/modules/ssb/session";
import type { GtoReflection, SsbSession } from "@/modules/ssb/types";

const textareaCls =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[13px] leading-relaxed text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-600";

export default function GtoPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [session, setSession] = useState<SsbSession | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [plans, setPlans] = useState<Record<string, string>>({});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);

  useEffect(() => {
    const user = getCurrentUser();
    if (!user) return;
    setEmail(user.email);
    const loaded = loadSession(user.email);
    setSession(loaded);
    if (loaded?.gto) {
      const p: Record<string, string> = {};
      const a: Record<string, string> = {};
      for (const entry of loaded.gto) {
        p[entry.taskId] = entry.plan;
        entry.answers.forEach((ans, i) => {
          a[`${entry.taskId}:${i}`] = ans.answer;
        });
      }
      setPlans(p);
      setAnswers(a);
    }
  }, []);

  const tasks = getGtoTasks();

  function finish() {
    if (!email || !session) return;
    const gto: GtoReflection[] = tasks.map((task) => ({
      taskId: task.id,
      plan: plans[task.id] ?? "",
      answers: task.reflection_prompts.map((prompt, i) => ({
        prompt,
        answer: answers[`${task.id}:${i}`] ?? "",
      })),
    }));
    const next = markComplete({ ...session, gto }, "gto");
    setSession(saveSession(email, next));
    setDone(true);
  }

  const reflected = tasks.filter((t) =>
    t.reflection_prompts.some((_, i) => (answers[`${t.id}:${i}`] ?? "").trim()),
  ).length;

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

  if (done) {
    return (
      <main className="flex-1 bg-zinc-50">
        <div className="mx-auto max-w-md px-5 py-8 pb-16">
          <Link href="/ssb" className="text-xs font-semibold text-emerald-700">
            ← SSB Mock
          </Link>
          <h1 className="mt-2 text-xl font-bold text-emerald-950">GTO reflection saved</h1>
          <p className="mt-1 text-xs leading-relaxed text-zinc-500">
            You reflected on {reflected} of {tasks.length} tasks. Remember what this stage is and
            is not: you have rehearsed the thinking, not the doing. The obstacles, the load and
            the group are the parts that actually get assessed, and they need a ground and eight
            other candidates.
          </p>
          <Link
            href="/ssb/interview"
            className="mt-4 block rounded-lg bg-emerald-800 px-4 py-3 text-center text-sm font-bold text-white"
          >
            Continue to the interview →
          </Link>
          <Link
            href="/ssb"
            className="mt-2 block rounded-lg border border-zinc-300 bg-white px-4 py-3 text-center text-sm font-bold text-zinc-700"
          >
            Back to overview
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 bg-zinc-50">
      <div className="mx-auto max-w-md px-5 py-6 pb-16">
        <Link href="/ssb" className="text-xs font-semibold text-emerald-700">
          ← SSB Mock
        </Link>
        <h1 className="mt-2 text-xl font-bold text-emerald-950">Days 3–4 — GTO</h1>

        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-[11px] font-bold text-amber-900">These tasks cannot be simulated</p>
          <p className="mt-1 text-[11px] leading-relaxed text-amber-800">
            Most GTO tasks are physical and done in a group of eight or nine, outdoors, with a
            Group Testing Officer watching. No app can stand in for that, and one that claimed to
            would be lying to you. What this stage does instead: give you each task, what it asks
            of you, and questions to answer honestly after you have practised it for real.
          </p>
        </div>

        <p className="mt-3 text-[11px] text-zinc-500">
          {reflected} of {tasks.length} tasks reflected on
        </p>

        <div className="mt-3 space-y-2">
          {tasks.map((task) => {
            const isOpen = open === task.id;
            const hasAnswers = task.reflection_prompts.some(
              (_, i) => (answers[`${task.id}:${i}`] ?? "").trim(),
            );
            return (
              <div key={task.id} className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
                <button
                  onClick={() => setOpen(isOpen ? null : task.id)}
                  className="flex w-full items-start justify-between gap-2 px-4 py-3 text-left"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-zinc-900">{task.name}</p>
                    <p className="mt-0.5 text-[10px] uppercase tracking-wide text-zinc-400">
                      {task.physical ? "Physical / group task" : "Indoor task"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {hasAnswers && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        ✓
                      </span>
                    )}
                    <span className="text-xs text-zinc-400">{isOpen ? "▲" : "▼"}</span>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-zinc-100 px-4 py-3">
                    <p className="text-[12px] leading-relaxed text-zinc-600">{task.description}</p>
                    <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-[11px] leading-relaxed text-emerald-900">
                      <span className="font-semibold">How to prepare: </span>
                      {task.prepare}
                    </p>

                    {(task.kind === "planning" || task.kind === "speaking") && (
                      <div className="mt-3">
                        <label className="text-[12px] font-semibold text-zinc-700">
                          {task.kind === "planning"
                            ? "Write a plan: order the problems, allot people and resources, give a timeline."
                            : "Draft your three-part outline for a topic of your choice."}
                        </label>
                        <textarea
                          rows={5}
                          value={plans[task.id] ?? ""}
                          onChange={(e) =>
                            setPlans((prev) => ({ ...prev, [task.id]: e.target.value }))
                          }
                          className={textareaCls}
                        />
                      </div>
                    )}

                    <div className="mt-3 space-y-2">
                      {task.reflection_prompts.map((prompt, i) => (
                        <div key={prompt}>
                          <label className="text-[12px] leading-snug text-zinc-700">{prompt}</label>
                          <textarea
                            rows={2}
                            value={answers[`${task.id}:${i}`] ?? ""}
                            onChange={(e) =>
                              setAnswers((prev) => ({ ...prev, [`${task.id}:${i}`]: e.target.value }))
                            }
                            className={textareaCls}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <button
          onClick={finish}
          className="mt-4 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white"
        >
          Save GTO reflection →
        </button>

        <p className="mt-6 rounded-lg border border-zinc-200 bg-white p-3 text-[10px] leading-relaxed text-zinc-400">
          ⚠ {GTO_CONVENTION_NOTE}
        </p>
      </div>
    </main>
  );
}
