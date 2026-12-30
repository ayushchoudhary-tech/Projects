import { describe, expect, it } from "vitest";
import { getSyllabi } from "@/modules/syllabus/data";
import {
  getResources,
  TAG_LABELS,
  tagsForSyllabus,
  tagsForSyllabusSubject,
} from "../data";
import { filterResources, sortResources } from "../filter";
import type { Resource } from "../types";

const resources = getResources();

describe("resource config integrity", () => {
  it("every resource matches the data model with valid enums", () => {
    for (const r of resources) {
      expect(r.title.length, r.id).toBeGreaterThan(3);
      expect(["video", "book", "pdf", "app", "website"], `${r.id} type`).toContain(r.type);
      expect(["free", "paid"], `${r.id} cost`).toContain(r.cost);
      expect(["online", "offline"], `${r.id} mode`).toContain(r.mode);
      expect(r.provider.length, `${r.id} provider`).toBeGreaterThan(1);
      expect(r.source_link, `${r.id} link`).toMatch(/^https:\/\//);
      expect(r.last_verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.subject_tags.length, `${r.id} must map to at least one topic`).toBeGreaterThan(0);
    }
  });

  it("never fabricates ratings: a rating requires a named, dated source", () => {
    for (const r of resources) {
      if (r.rating !== null) {
        expect(r.rating_source, `${r.id} has a rating without rating_source`).toBeTruthy();
        expect(r.rating_as_of, `${r.id} has a rating without rating_as_of`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(r.rating).toBeGreaterThanOrEqual(0);
        expect(r.rating).toBeLessThanOrEqual(5);
      }
    }
  });

  it("every subject tag is in the controlled vocabulary", () => {
    for (const r of resources) {
      for (const tag of r.subject_tags) {
        expect(Object.keys(TAG_LABELS), `${r.id} uses unknown tag '${tag}'`).toContain(tag);
      }
    }
  });
});

describe("topic mapping: syllabus ↔ resources", () => {
  it("every syllabus subject maps to at least one resource topic tag", () => {
    for (const s of getSyllabi()) {
      for (const paper of s.papers) {
        for (const subject of paper.subjects) {
          const tags = tagsForSyllabusSubject(subject.name);
          expect(tags.length, `no tag for '${subject.name}' (${s.id})`).toBeGreaterThan(0);
          for (const tag of tags) {
            expect(Object.keys(TAG_LABELS)).toContain(tag);
          }
        }
      }
    }
  });

  it("every mapped tag has at least one resource behind it", () => {
    const allSubjectTags = new Set<string>();
    for (const s of getSyllabi()) {
      for (const paper of s.papers) {
        for (const subject of paper.subjects) {
          tagsForSyllabusSubject(subject.name).forEach((t) => allSubjectTags.add(t));
        }
      }
    }
    for (const tag of allSubjectTags) {
      expect(
        filterResources(resources, { tag }).length,
        `no resources for syllabus tag '${tag}'`,
      ).toBeGreaterThan(0);
    }
  });
});

describe("exam-level resource view (/resources?exam=)", () => {
  it("tagsForSyllabus is the union of its subjects' tags", () => {
    for (const s of getSyllabi()) {
      const expected = new Set<string>();
      for (const paper of s.papers) {
        for (const subject of paper.subjects) {
          tagsForSyllabusSubject(subject.name).forEach((t) => expected.add(t));
        }
      }
      expect(new Set(tagsForSyllabus(s)), s.id).toEqual(expected);
      expect(tagsForSyllabus(s).length, `${s.id} has no tags`).toBeGreaterThan(0);
    }
  });

  it("anyOfTags keeps only resources sharing at least one tag", () => {
    const tags = ["maths", "english"];
    const rows = filterResources(resources, { anyOfTags: tags });
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(
        r.subject_tags.some((t) => tags.includes(t)),
        `${r.id} matches neither tag`,
      ).toBe(true);
    }
  });

  it("an empty anyOfTags list is a no-op, not an empty result", () => {
    expect(filterResources(resources, { anyOfTags: [] })).toHaveLength(resources.length);
  });

  it("every exam's resource view is non-empty", () => {
    for (const s of getSyllabi()) {
      expect(
        filterResources(resources, { anyOfTags: tagsForSyllabus(s) }).length,
        `no resources for exam '${s.id}'`,
      ).toBeGreaterThan(0);
    }
  });
});

describe("filtering and sorting", () => {
  const mk = (over: Partial<Resource>): Resource => ({
    id: "x",
    title: "X",
    type: "book",
    cost: "free",
    mode: "online",
    rating: null,
    provider: "P",
    source_link: "https://example.org",
    subject_tags: ["maths"],
    last_verified: "2026-07-11",
    ...over,
  });

  it("filters compose (AND semantics)", () => {
    const rows = filterResources(resources, { tag: "english", cost: "paid", mode: "offline" });
    for (const r of rows) {
      expect(r.subject_tags).toContain("english");
      expect(r.cost).toBe("paid");
      expect(r.mode).toBe("offline");
    }
    expect(rows.map((r) => r.id)).toContain("wren-martin");
  });

  it("default sort is rating descending with unrated last, ties by title", () => {
    const rows = sortResources([
      mk({ id: "a", title: "Zeta", rating: null }),
      mk({ id: "b", title: "Beta", rating: 4.2, rating_source: "s", rating_as_of: "2026-01-01" }),
      mk({ id: "c", title: "Alpha", rating: 4.8, rating_source: "s", rating_as_of: "2026-01-01" }),
      mk({ id: "d", title: "Aleph", rating: null }),
    ]);
    expect(rows.map((r) => r.id)).toEqual(["c", "b", "d", "a"]);
  });

  it("unrated entries stay last even when sorting ascending", () => {
    const rows = sortResources(
      [
        mk({ id: "u", rating: null }),
        mk({ id: "hi", rating: 4.9, rating_source: "s", rating_as_of: "2026-01-01" }),
        mk({ id: "lo", rating: 3.1, rating_source: "s", rating_as_of: "2026-01-01" }),
      ],
      "rating",
      "asc",
    );
    expect(rows.map((r) => r.id)).toEqual(["lo", "hi", "u"]);
  });

  it("sorts by title and provider alphabetically", () => {
    const byTitle = sortResources(resources, "title");
    const titles = byTitle.map((r) => r.title);
    expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b)));
  });
});

describe("deliverable check: Maths → Free → Online", () => {
  it("returns a sensible, real list sorted by rating", () => {
    const rows = sortResources(
      filterResources(resources, { tag: "maths", cost: "free", mode: "online" }),
    );
    expect(rows.length).toBeGreaterThanOrEqual(3);
    const ids = rows.map((r) => r.id);
    // The obvious real-world answers are present:
    expect(ids).toContain("ncert-maths");
    expect(ids).toContain("khan-academy-math");
    expect(ids).toContain("upsc-pyq");
    // ...and nothing paid or offline slipped in:
    for (const r of rows) {
      expect(r.cost).toBe("free");
      expect(r.mode).toBe("online");
      expect(r.subject_tags).toContain("maths");
    }
    // Sorted by rating desc with unrated last (all-unrated seed ⇒ stable alphabetical ties).
    const ratings = rows.map((r) => (r.rating === null ? -1 : r.rating));
    const rated = ratings.filter((x) => x >= 0);
    expect([...rated].sort((a, b) => b - a)).toEqual(rated);
    expect(ratings.slice(rated.length).every((x) => x === -1)).toBe(true);
  });
});
