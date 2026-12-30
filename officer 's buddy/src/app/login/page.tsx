"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { login } from "@/modules/auth/storage";

const inputCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-600";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await login(email, password);
    setBusy(false);
    if (!res.ok) return setError(res.error ?? "Login failed.");
    router.push("/eligibility");
  }

  return (
    <main className="flex-1 flex items-center bg-zinc-50">
      <div className="w-full max-w-md mx-auto px-5 py-10">
        <h1 className="text-2xl font-bold text-emerald-950">Welcome back</h1>
        <p className="text-xs text-zinc-500 mt-1">
          Log in to see your eligibility results.
        </p>
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-600 mb-1" htmlFor="email">
              Email
            </label>
            <input id="email" type="email" required className={inputCls} value={email}
              onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-600 mb-1" htmlFor="password">
              Password
            </label>
            <input id="password" type="password" required className={inputCls} value={password}
              onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </div>
          {error && (
            <p className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy}
            className="w-full rounded-xl bg-emerald-800 text-white font-semibold py-3.5 disabled:opacity-60 active:scale-[0.98] transition">
            {busy ? "Logging in…" : "Log in"}
          </button>
        </form>
        <p className="text-center text-xs text-zinc-500 mt-5">
          New here?{" "}
          <Link href="/signup" className="text-emerald-700 font-semibold">
            Create your profile
          </Link>
        </p>
      </div>
    </main>
  );
}
