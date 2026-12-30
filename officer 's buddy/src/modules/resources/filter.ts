// Pure filter/sort over the resource library — the comparison table's core.
// Kept framework-free so it is unit-testable and O(n) per operation (n is
// small; a single pass filter + one sort keeps the UI instant).

import type { Resource, ResourceFilters, SortKey } from "./types";

export function filterResources(
  resources: Resource[],
  filters: ResourceFilters,
): Resource[] {
  return resources.filter((r) => {
    if (filters.tag && !r.subject_tags.includes(filters.tag)) return false;
    if (
      filters.anyOfTags &&
      filters.anyOfTags.length > 0 &&
      !r.subject_tags.some((t) => filters.anyOfTags!.includes(t))
    ) {
      return false;
    }
    if (filters.type && r.type !== filters.type) return false;
    if (filters.cost && r.cost !== filters.cost) return false;
    if (filters.mode && r.mode !== filters.mode) return false;
    return true;
  });
}

/**
 * Default sort: rating descending with unrated entries last (never invent an
 * implicit rating for them), ties broken alphabetically by title.
 */
export function sortResources(
  resources: Resource[],
  key: SortKey = "rating",
  direction: "asc" | "desc" = key === "rating" ? "desc" : "asc",
): Resource[] {
  const sign = direction === "asc" ? 1 : -1;
  return [...resources].sort((a, b) => {
    let cmp = 0;
    if (key === "rating") {
      const ar = a.rating;
      const br = b.rating;
      if (ar === null && br === null) cmp = 0;
      else if (ar === null) return 1; // unrated always last, regardless of direction
      else if (br === null) return -1;
      else cmp = ar - br;
    } else {
      cmp = String(a[key]).localeCompare(String(b[key]));
    }
    if (cmp !== 0) return cmp * sign;
    return a.title.localeCompare(b.title);
  });
}
