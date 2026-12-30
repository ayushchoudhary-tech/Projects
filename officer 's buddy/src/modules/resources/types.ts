// Resource library — data model per the Loop-3 spec.

export type ResourceType = "video" | "book" | "pdf" | "app" | "website";
export type ResourceCost = "free" | "paid";
export type ResourceMode = "online" | "offline";

export interface Resource {
  id: string;
  title: string;
  type: ResourceType;
  cost: ResourceCost;
  mode: ResourceMode;
  /**
   * null = "Unrated". Never invent a number: when a verifiable rating exists,
   * set rating AND rating_source + rating_as_of (tests enforce this).
   */
  rating: number | null;
  rating_source?: string;
  rating_as_of?: string;
  provider: string;
  source_link: string;
  /** Topic mapping — controlled vocabulary in data.ts (TAG_LABELS). */
  subject_tags: string[];
  last_verified: string;
  note?: string;
}

export interface ResourceFilters {
  tag?: string;
  /** Exam-level filter: keep resources sharing ANY of these tags (ANDed with the rest). */
  anyOfTags?: string[];
  type?: ResourceType;
  cost?: ResourceCost;
  mode?: ResourceMode;
}

export type SortKey = "rating" | "title" | "provider" | "type" | "cost";
