"use client";

import { useEffect, useRef, useState } from "react";

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(s / 60);
  const seconds = s % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * A per-item countdown for the psychology tests, where the clock is the point:
 * WAT gives 15 seconds a word, TAT 4 minutes a story. Restarts whenever `key`
 * changes, so the caller re-keys it on each item.
 *
 * Counts against a deadline captured on mount rather than decrementing a
 * counter, so a throttled tab cannot hand back extra seconds.
 */
export default function StageTimer({
  seconds,
  onExpire,
  label,
  paused = false,
}: {
  seconds: number;
  onExpire: () => void;
  label?: string;
  paused?: boolean;
}) {
  const [remaining, setRemaining] = useState(seconds);
  // Set in the effect below, never during render — Date.now() is impure and a
  // re-render would otherwise quietly hand back extra time.
  const deadlineRef = useRef<number>(0);
  const fired = useRef(false);

  useEffect(() => {
    deadlineRef.current = Date.now() + seconds * 1000;
    fired.current = false;
    setRemaining(seconds);
  }, [seconds]);

  useEffect(() => {
    if (paused) return;
    function tick() {
      const left = Math.max(0, Math.round((deadlineRef.current - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0 && !fired.current) {
        fired.current = true;
        onExpire();
      }
    }
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [onExpire, paused]);

  const fraction = seconds > 0 ? remaining / seconds : 0;
  const urgent = fraction <= 0.15;
  const warning = fraction <= 0.4 && !urgent;

  return (
    <div className="flex items-center gap-2">
      {label && <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">{label}</span>}
      <div
        role="timer"
        aria-live={urgent ? "assertive" : "off"}
        className={`rounded-md px-2 py-1 font-mono text-xs font-bold tabular-nums ${
          urgent
            ? "bg-red-100 text-red-700"
            : warning
              ? "bg-amber-100 text-amber-700"
              : "bg-emerald-100 text-emerald-800"
        }`}
      >
        {formatClock(remaining)}
      </div>
    </div>
  );
}
