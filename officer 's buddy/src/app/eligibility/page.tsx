"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getCurrentUser, logout } from "@/modules/auth/storage";
import {
  checkEligibility,
  sortByEligibility,
} from "@/modules/eligibility-engine/engine";
import { getExamRules } from "@/modules/eligibility-engine/rules";
import type { EligibilityResult } from "@/modules/eligibility-engine/types";
import { getSyllabiForRule } from "@/modules/syllabus/data";
import { getPatternsForSyllabus } from "@/modules/mock-test/patterns";

function ResultCard({ r }: { r: EligibilityResult }) {
  const [open, setOpen] = useState(false);
  const syllabi = getSyllabiForRule(r.ruleId);
  return (
    <div
      className={`rounded-xl border p-4 ${
        r.eligible
          ? "border-emerald-300 bg-emerald-50"
          : "border-zinc-200 bg-white"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
            {r.exam}
          </p>
          <h3 className="text-sm font-bold text-zinc-900 mt-0.5">{r.entry}</h3>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
            r.eligible
              ? "bg-emerald-600 text-white"
              : "bg-zinc-200 text-zinc-600"
          }`}
        >
          {r.eligible ? "ELIGIBLE" : "NOT ELIGIBLE"}
        </span>
      </div>

      {!r.eligible && (
        <ul className="mt-3 space-y-1.5">
          {r.reasons.map((reason, i) => (
            <li key={i} className="flex gap-2 text-xs text-red-700 leading-relaxed">
              <span aria-hidden>✕</span>
              <span>{reason}</span>
            </li>
          ))}
        </ul>
      )}

      {r.eligible && (
        <>
          <button
            onClick={() => setOpen(!open)}
            className="mt-2 text-xs font-semibold text-emerald-700"
          >
            {open ? "Hide details ▲" : "Why am I eligible? ▼"}
          </button>
          {open && (
            <ul className="mt-2 space-y-1.5">
              {r.reasons.map((reason, i) => (
                <li key={i} className="flex gap-2 text-xs text-emerald-800 leading-relaxed">
                  <span aria-hidden>✓</span>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {syllabi.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {syllabi.map((s) => (
            <Link
              key={s.id}
              href={`/syllabus/${s.id}`}
              className={`text-xs font-semibold rounded-lg px-3 py-1.5 ${
                r.eligible
                  ? "bg-emerald-700 text-white"
                  : "border border-zinc-300 text-zinc-600"
              }`}
            >
              📚 Syllabus{syllabi.length > 1 ? `: ${s.id.toUpperCase()}` : ""}
            </Link>
          ))}
          {syllabi.map((s) => (
            <Link
              key={`res-${s.id}`}
              href={`/resources?exam=${s.id}`}
              className={`text-xs font-semibold rounded-lg px-3 py-1.5 border ${
                r.eligible
                  ? "border-emerald-300 bg-white text-emerald-700"
                  : "border-zinc-300 text-zinc-600"
              }`}
            >
              📖 Resources{syllabi.length > 1 ? `: ${s.id.toUpperCase()}` : ""}
            </Link>
          ))}
          {syllabi
            .filter((s) => getPatternsForSyllabus(s.id).length > 0)
            .map((s) => (
              <Link
                key={`mock-${s.id}`}
                href={`/mock-tests?exam=${s.id}`}
                className={`text-xs font-semibold rounded-lg px-3 py-1.5 border ${
                  r.eligible
                    ? "border-emerald-300 bg-white text-emerald-700"
                    : "border-zinc-300 text-zinc-600"
                }`}
              >
                📝 Mock tests{syllabi.length > 1 ? `: ${s.id.toUpperCase()}` : ""}
              </Link>
            ))}
        </div>
      )}

      {r.notes && r.notes.length > 0 && (
        <ul className="mt-3 space-y-1">
          {r.notes.map((n, i) => (
            <li key={i} className="text-[11px] text-zinc-500 leading-relaxed">
              ℹ️ {n}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 pt-2 border-t border-zinc-200/70 text-[10px] text-zinc-400 leading-relaxed">
        Source:{" "}
        <a
          href={r.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="underline text-zinc-500"
        >
          {new URL(r.source_url).hostname}
        </a>{" "}
        · verified {r.last_verified}
        {r.verification_note && (
          <span className="block mt-1 text-amber-600/90">
            ⚠ {r.verification_note}
          </span>
        )}
      </div>
    </div>
  );
}

export default function EligibilityPage() {
  const router = useRouter();
  const [results, setResults] = useState<EligibilityResult[] | null>(null);
  const [name, setName] = useState("");

  useEffect(() => {
    const user = getCurrentUser();
    if (!user) {
      router.replace("/login");
      return;
    }
    setName(user.profile.name);
    setResults(sortByEligibility(checkEligibility(user.profile, getExamRules())));
  }, [router]);

  if (!results) {
    return (
      <main className="flex-1 flex items-center justify-center bg-zinc-50">
        <p className="text-sm text-zinc-500">Checking eligibility…</p>
      </main>
    );
  }

  const eligible = results.filter((r) => r.eligible);
  const notEligible = results.filter((r) => !r.eligible);

  return (
    <main className="flex-1 bg-zinc-50">
      <div className="max-w-md mx-auto px-5 py-8 pb-16">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-emerald-950">
              Your eligibility
            </h1>
            <p className="text-xs text-zinc-500 mt-1">
              {name} · {eligible.length} of {results.length} entries open to you
            </p>
          </div>
          <button
            onClick={() => {
              logout();
              router.push("/");
            }}
            className="text-xs font-semibold text-zinc-500 border border-zinc-300 rounded-lg px-3 py-1.5"
          >
            Log out
          </button>
        </div>

        {eligible.length > 0 ? (
          <section className="mt-6">
            <h2 className="text-sm font-bold text-emerald-800 mb-3">
              ✅ You can apply for these ({eligible.length})
            </h2>
            <div className="space-y-3">
              {eligible.map((r) => <ResultCard key={r.ruleId} r={r} />)}
            </div>
          </section>
        ) : (
          <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-sm p-4 leading-relaxed">
            No entries match your current profile — but rules change with every
            notification cycle, and the reasons below tell you exactly what
            gates each entry.
          </p>
        )}

        {notEligible.length > 0 && (
          <section className="mt-8">
            <h2 className="text-sm font-bold text-zinc-600 mb-1">
              Not eligible — and exactly why ({notEligible.length})
            </h2>
            <p className="text-[11px] text-zinc-400 mb-3">
              Transparency over dead ends: each card lists the precise rule your
              profile doesn&apos;t meet, so you know what could change.
            </p>
            <div className="space-y-3">
              {notEligible.map((r) => <ResultCard key={r.ruleId} r={r} />)}
            </div>
          </section>
        )}

        <p className="mt-8 text-[11px] text-zinc-400 leading-relaxed">
          ⚠️ This screening is based on rules as of their last-verified dates.
          Always confirm against the current official notification before
          applying — cutoff dates change every cycle.
        </p>
        <Link
          href="/signup"
          className="block text-center mt-4 text-xs font-semibold text-emerald-700"
        >
          Profile changed? Create a new profile
        </Link>
      </div>
    </main>
  );
}
