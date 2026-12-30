// Turns a measured weakness into something to do about it, by reaching back
// into the Loop-3 resource library.
//
// The honesty rule from Loop 3 carries through: resources.json ships every
// entry as "Unrated" until a verifiable rating exists, so this module must not
// promise "top-rated" when nothing is rated. It reports which case it is and
// the UI says so.

import { getResources, TAG_LABELS } from "@/modules/resources/data";
import { filterResources, sortResources } from "@/modules/resources/filter";
import type { Resource } from "@/modules/resources/types";
import type { Recommendation, WeakTopicRow } from "./types";

/** How many resources to put beside one weakness before it becomes a list to ignore. */
export const RESOURCES_PER_WEAKNESS = 3;

/** Below this accuracy a topic is worth recommending against. */
export const RECOMMEND_BELOW = 60;

/**
 * Resources for one subject tag, free ones first because a candidate reading a
 * weakness prompt should not be sent straight to a paywall — then by rating,
 * which puts unrated entries last rather than inventing a position for them.
 */
export function resourcesForSubject(
  subject: string,
  limit = RESOURCES_PER_WEAKNESS,
  all: Resource[] = getResources(),
): Resource[] {
  const matching = filterResources(all, { tag: subject });
  const free = sortResources(filterResources(matching, { cost: "free" }), "rating", "desc");
  if (free.length >= limit) return free.slice(0, limit);

  // Top up with paid entries only when there are not enough free ones.
  const paid = sortResources(filterResources(matching, { cost: "paid" }), "rating", "desc");
  return [...free, ...paid].slice(0, limit);
}

function reasonFor(
  subjectLabel: string,
  topics: string[],
  accuracy: number,
  attempted: number,
  resources: Resource[],
  unrated: boolean,
): string {
  const list =
    topics.length === 1
      ? topics[0]
      : `${topics.slice(0, -1).join(", ")} and ${topics[topics.length - 1]}`;
  const head = `You are at ${accuracy}% across ${attempted} attempted questions on ${list}.`;

  if (resources.length === 0) {
    return `${head} The library has nothing tagged ${subjectLabel} yet.`;
  }
  return unrated
    ? `${head} None of these carry a verified rating yet, so they are listed alphabetically, not ranked.`
    : `${head} Rated entries come first.`;
}

/**
 * Recommendations for the weakest areas, worst first, grouped by subject.
 *
 * Only genuinely weak topics qualify — a dashboard that recommends work on
 * something the candidate is already good at trains them to ignore it.
 */
export function buildRecommendations(
  weakTopics: WeakTopicRow[],
  limit = 3,
  all: Resource[] = getResources(),
): Recommendation[] {
  const bySubject = new Map<string, WeakTopicRow[]>();
  for (const weak of weakTopics) {
    if (weak.accuracy >= RECOMMEND_BELOW) continue;
    const list = bySubject.get(weak.subject);
    if (list) list.push(weak);
    else bySubject.set(weak.subject, [weak]);
  }

  return [...bySubject.entries()]
    .map(([subject, rows]) => {
      const sorted = [...rows].sort((a, b) => a.accuracy - b.accuracy);
      const correct = sorted.reduce((a, r) => a + r.correct, 0);
      const attempted = sorted.reduce((a, r) => a + r.total, 0);
      const resources = resourcesForSubject(subject, RESOURCES_PER_WEAKNESS, all);
      const unrated = resources.length > 0 && resources.every((r) => r.rating === null);
      const subjectLabel = TAG_LABELS[subject] ?? subject;
      const accuracy = attempted === 0 ? 0 : Math.round((correct / attempted) * 100);

      return {
        subject,
        subjectLabel,
        topics: sorted.map((r) => ({ topic: r.topic, accuracy: r.accuracy, attempted: r.total })),
        accuracy,
        attempted,
        reason: reasonFor(
          subjectLabel,
          sorted.map((r) => r.topic),
          accuracy,
          attempted,
          resources,
          unrated,
        ),
        resources,
        unrated,
      };
    })
    .sort((a, b) => a.accuracy - b.accuracy || b.attempted - a.attempted)
    .slice(0, limit);
}
