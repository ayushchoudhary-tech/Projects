"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getCurrentUser } from "@/modules/auth/storage";
import {
  daysSinceVerified,
  getSyllabi,
  STALE_AFTER_DAYS,
  syllabusStats,
} from "@/modules/syllabus/data";
import { loadProgress } from "@/modules/syllabus/progress";
import type { TopicProgress } from "@/modules/syllabus/types";

export default function SyllabusListPage() {
  const [progress, setProgress] = useState<TopicProgress>({});
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    const user = getCurrentUser();
    if (user) {
      setLoggedIn(true);
      setProgress(loadProgress(user.email));
    }
  }, []);

  const syllabi = getSyllabi();

  return (
    <main className="flex-1 bg-zinc-50">
      <div className="max-w-md mx-auto px-5 py-8 pb-16">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-emerald-950">Syllabus</h1>
          <Link
            href={loggedIn ? "/eligibility" : "/"}
            className="text-xs font-semibold text-emerald-700"
          >
            ← Back
          </Link>
        </div>
        <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
          Official subject-wise syllabi, transcribed from notification PDFs.
          Tick topics as you cover them — your progress feeds the dashboard.
        </p>

        <div className="mt-6 space-y-3">
          {syllabi.map((s) => {
            const stats = syllabusStats(s, progress);
            const stale = daysSinceVerified(s) > STALE_AFTER_DAYS;
            return (
              <Link
                key={s.id}
                href={`/syllabus/${s.id}`}
                className="block rounded-xl border border-zinc-200 bg-white p-4 active:scale-[0.99] transition"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-sm font-bold text-zinc-900">{s.exam}</h2>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      stale
                        ? "bg-amber-100 text-amber-700"
                        : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    {stale ? "⚠ RE-VERIFY" : `✓ ${s.last_verified}`}
                  </span>
                </div>
                {loggedIn && stats.total > 0 && (
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] text-zinc-500 mb-1">
                      <span>
                        {stats.done}/{stats.total} topics covered
                      </span>
                      <span>{stats.percent}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all"
                        style={{ width: `${stats.percent}%` }}
                      />
                    </div>
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      </div>
    </main>
  );
}
