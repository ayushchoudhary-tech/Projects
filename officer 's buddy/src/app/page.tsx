"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getCurrentUser } from "@/modules/auth/storage";

export default function Home() {
  const [userName, setUserName] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setUserName(getCurrentUser()?.profile.name ?? null);
    setReady(true);
  }, []);

  return (
    <main className="flex-1 flex flex-col items-center justify-center px-6 py-12 bg-gradient-to-b from-emerald-950 via-emerald-900 to-emerald-950 text-emerald-50">
      <div className="w-full max-w-md text-center space-y-6">
        <p className="text-5xl" aria-hidden>🎖️</p>
        <h1 className="text-3xl font-bold tracking-tight">
          Officer&apos;s Buddy
        </h1>
        <p className="text-emerald-200 text-sm leading-relaxed">
          Your companion for Indian defence exams — NDA, CDS, AFCAT, TES, Navy
          SSC, ACC, Territorial Army &amp; SSB prep. Create a profile and
          instantly see every entry you are eligible for, with the exact reason
          why.
        </p>

        {ready && (
          <div className="space-y-3 pt-2">
            {userName ? (
              <>
                <p className="text-sm text-emerald-300">
                  Welcome back, {userName}.
                </p>
                <Link
                  href="/dashboard"
                  className="block w-full rounded-xl bg-amber-400 text-emerald-950 font-semibold py-3.5 active:scale-[0.98] transition"
                >
                  My progress dashboard
                </Link>
                <Link
                  href="/eligibility"
                  className="block w-full rounded-xl border border-emerald-400/40 text-emerald-100 font-medium py-3.5 active:scale-[0.98] transition"
                >
                  View my eligible exams
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/signup"
                  className="block w-full rounded-xl bg-amber-400 text-emerald-950 font-semibold py-3.5 active:scale-[0.98] transition"
                >
                  Create my profile
                </Link>
                <Link
                  href="/login"
                  className="block w-full rounded-xl border border-emerald-400/40 text-emerald-100 font-medium py-3.5 active:scale-[0.98] transition"
                >
                  I already have an account
                </Link>
              </>
            )}
          </div>
        )}

        <p className="text-[11px] text-emerald-400/70 pt-4 leading-relaxed">
          Every eligibility rule in this app is sourced from official
          notifications (upsc.gov.in, joinindianarmy.nic.in,
          indianairforce.nic.in, joinindiannavy.gov.in, ssc.gov.in) and shows
          its source and last-verified date. Always confirm against the
          official notification before applying.
        </p>
      </div>
    </main>
  );
}
