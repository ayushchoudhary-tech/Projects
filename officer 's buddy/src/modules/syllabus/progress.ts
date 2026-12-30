// Per-user topic progress, persisted in localStorage (same Loop-1 stub
// strategy as auth — swapped for a backend later behind this same API).
// The dashboard module (Loop 6) reads progress through these functions.

import type { TopicProgress } from "./types";

const KEY_PREFIX = "ob_topic_progress_v1:";

export function loadProgress(email: string): TopicProgress {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(
      window.localStorage.getItem(KEY_PREFIX + email.toLowerCase()) ?? "{}",
    );
  } catch {
    return {};
  }
}

export function saveProgress(email: string, progress: TopicProgress): void {
  window.localStorage.setItem(
    KEY_PREFIX + email.toLowerCase(),
    JSON.stringify(progress),
  );
}

/** Pure toggle — returns a new progress map with the topic flipped. */
export function toggleTopic(
  progress: TopicProgress,
  key: string,
): TopicProgress {
  const next: TopicProgress = { ...progress };
  if (next[key]) {
    delete next[key];
  } else {
    next[key] = true;
  }
  return next;
}
