"use client";

import { useEffect, useRef, useState } from "react";

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Countdown against a fixed deadline rather than a decrementing counter, so a
 * throttled background tab or a device sleep cannot hand the candidate extra
 * time. Fires onExpire exactly once.
 */
export default function Timer({
  deadline,
  onExpire,
}: {
  deadline: number;
  onExpire: () => void;
}) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.round((deadline - Date.now()) / 1000)),
  );
  const fired = useRef(false);

  useEffect(() => {
    function tick() {
      const left = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0 && !fired.current) {
        fired.current = true;
        onExpire();
      }
    }
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [deadline, onExpire]);

  const urgent = remaining <= 60;
  const warning = remaining <= 300 && !urgent;

  return (
    <div
      role="timer"
      aria-live={urgent ? "assertive" : "off"}
      className={`rounded-lg px-3 py-1.5 text-center font-mono text-sm font-bold tabular-nums ${
        urgent
          ? "bg-red-100 text-red-700"
          : warning
            ? "bg-amber-100 text-amber-700"
            : "bg-emerald-100 text-emerald-800"
      }`}
    >
      {formatClock(remaining)}
    </div>
  );
}
