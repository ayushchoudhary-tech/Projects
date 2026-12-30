"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getCurrentUser } from "@/modules/auth/storage";
import { getPiqSections, piqCompleteness, PIQ_CONVENTION_NOTE } from "@/modules/ssb/piq";
import { loadSession, saveSession } from "@/modules/ssb/session";
import type { PiqAnswers, SsbSession } from "@/modules/ssb/types";

const inputCls =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[13px] text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-600";

export default function PiqPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [session, setSession] = useState<SsbSession | null>(null);
  const [answers, setAnswers] = useState<PiqAnswers>({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const user = getCurrentUser();
    if (!user) return;
    setEmail(user.email);
    const loaded = loadSession(user.email);
    setSession(loaded);
    setAnswers(loaded?.piq ?? {});
  }, []);

  const completeness = piqCompleteness(answers);

  function update(id: string, value: string) {
    setAnswers((prev) => ({ ...prev, [id]: value }));
    setSaved(false);
  }

  function persist() {
    if (!email || !session) return;
    setSession(saveSession(email, { ...session, piq: answers }));
    setSaved(true);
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
      <div className="mx-auto max-w-md px-5 py-8 pb-16">
        <Link href="/ssb" className="text-xs font-semibold text-emerald-700">
          ← SSB Mock
        </Link>
        <h1 className="mt-2 text-xl font-bold text-emerald-950">
          Personal Information Questionnaire
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500">
          At a real board you fill this in on arrival and the interviewing officer asks from it.
          Answer it honestly — the mock interview builds its questions from what you write here,
          so a padded PIQ produces an interview you cannot defend.
        </p>

        <div className="mt-3 rounded-lg border border-zinc-200 bg-white p-3">
          <div className="mb-1 flex justify-between text-[11px] text-zinc-500">
            <span>
              {completeness.filled}/{completeness.total} fields
            </span>
            <span>{completeness.percent}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all"
              style={{ width: `${completeness.percent}%` }}
            />
          </div>
        </div>

        {getPiqSections().map((section) => (
          <section key={section.id} className="mt-6">
            <h2 className="text-sm font-bold text-emerald-900">{section.name}</h2>
            <div className="mt-2 space-y-3">
              {section.fields.map((field) => (
                <div key={field.id} className="rounded-lg border border-zinc-200 bg-white p-3">
                  <label htmlFor={field.id} className="text-[12px] font-semibold text-zinc-700">
                    {field.label}
                    {field.required && <span className="ml-1 text-red-500">*</span>}
                  </label>
                  {field.type === "textarea" ? (
                    <textarea
                      id={field.id}
                      rows={3}
                      value={answers[field.id] ?? ""}
                      onChange={(e) => update(field.id, e.target.value)}
                      className={inputCls}
                    />
                  ) : field.type === "select" ? (
                    <select
                      id={field.id}
                      value={answers[field.id] ?? ""}
                      onChange={(e) => update(field.id, e.target.value)}
                      className={inputCls}
                    >
                      <option value="">—</option>
                      {(field.options ?? []).map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={field.id}
                      type={field.type === "date" ? "date" : "text"}
                      value={answers[field.id] ?? ""}
                      onChange={(e) => update(field.id, e.target.value)}
                      className={inputCls}
                    />
                  )}
                  {field.interview_hooks.length > 0 && (answers[field.id] ?? "").trim() && (
                    <p className="mt-1.5 text-[10px] leading-relaxed text-emerald-700">
                      ↳ {field.interview_hooks.length} interview question
                      {field.interview_hooks.length > 1 ? "s" : ""} will come from this answer.
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))}

        {completeness.missingRequired.length > 0 && (
          <p className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
            Still needed before the interview: {completeness.missingRequired.map((f) => f.label).join(", ")}.
          </p>
        )}

        <button
          onClick={persist}
          className="mt-5 w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-bold text-white transition active:scale-[0.99]"
        >
          {saved ? "Saved ✓" : "Save PIQ"}
        </button>

        <p className="mt-6 rounded-lg border border-zinc-200 bg-white p-3 text-[10px] leading-relaxed text-zinc-400">
          ⚠ {PIQ_CONVENTION_NOTE}
        </p>
      </div>
    </main>
  );
}
