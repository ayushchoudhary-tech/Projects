import { describe, expect, it } from "vitest";
import { getExamRules } from "@/modules/eligibility-engine/rules";
import {
  daysSinceVerified,
  getSyllabiForRule,
  getSyllabusById,
  getSyllabi,
  STALE_AFTER_DAYS,
  subjectStats,
  syllabusStats,
  topicKey,
} from "../data";
import { toggleTopic } from "../progress";
import type { TopicProgress } from "../types";

const syllabi = getSyllabi();

describe("syllabus config integrity (data policy)", () => {
  const officialHosts = [
    "upsc.gov.in",
    "joinindianarmy.nic.in",
    "indianairforce.nic.in",
    "careerairforce.gov.in",
    "joinindiannavy.gov.in",
    "ssc.gov.in",
    "territorialarmy.in",
  ];

  it("every syllabus cites an official source with a PDF page/section and a verification date", () => {
    for (const s of syllabi) {
      const host = new URL(s.source_url).hostname.replace(/^www\./, "");
      expect(officialHosts, `${s.id} must cite an official source`).toContain(host);
      expect(s.source_section, `${s.id} must cite the PDF section`).toBeTruthy();
      expect(s.last_verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("is structured data, not text blobs: every paper has subjects and every subject has topics", () => {
    for (const s of syllabi) {
      expect(s.papers.length, `${s.id} must have at least one paper`).toBeGreaterThan(0);
      for (const paper of s.papers) {
        expect(paper.subjects.length, `${s.id}/${paper.name}`).toBeGreaterThan(0);
        for (const subject of paper.subjects) {
          expect(subject.topics.length, `${s.id}/${paper.name}/${subject.name}`).toBeGreaterThan(0);
          for (const topic of subject.topics) {
            expect(typeof topic).toBe("string");
            expect(topic.length).toBeGreaterThan(3);
          }
        }
      }
    }
  });

  it("every eligibility rule maps to at least one syllabus, and every mapping points at a real rule", () => {
    const ruleIds = getExamRules().map((r) => r.id);
    for (const ruleId of ruleIds) {
      expect(
        getSyllabiForRule(ruleId).length,
        `rule ${ruleId} has no syllabus`,
      ).toBeGreaterThan(0);
    }
    for (const s of syllabi) {
      for (const mapped of s.applies_to_rule_ids) {
        expect(ruleIds, `${s.id} maps to unknown rule ${mapped}`).toContain(mapped);
      }
    }
  });

  it("AFCAT technical applicants get both AFCAT and EKT syllabi", () => {
    const ids = getSyllabiForRule("afcat-2-2026-ground-tech").map((s) => s.id);
    expect(ids).toContain("afcat");
    expect(ids).toContain("afcat-ekt");
  });
});

describe("deliverable check: CDS shows the real official subject-wise syllabus", () => {
  it("CDS (IMA/INA/AFA) has three papers with the official subjects", () => {
    const cds = getSyllabusById("cds");
    expect(cds).toBeDefined();
    expect(cds!.papers).toHaveLength(3);
    expect(cds!.papers.map((p) => p.name)).toEqual([
      "Paper 1 — English",
      "Paper 2 — General Knowledge",
      "Paper 3 — Elementary Mathematics",
    ]);
    const maths = cds!.papers[2];
    const subjectNames = maths.subjects.map((s) => s.name);
    expect(subjectNames).toEqual(
      expect.arrayContaining([
        "Arithmetic",
        "Algebra",
        "Trigonometry",
        "Geometry",
        "Mensuration",
        "Statistics",
      ]),
    );
    // Real topics, e.g. Euclidean algorithm sits in Arithmetic per the notification
    const arithmetic = maths.subjects.find((s) => s.name === "Arithmetic")!;
    expect(arithmetic.topics.join(" ")).toMatch(/Euclidean algorithm/);
  });

  it("CDS OTA variant has only English and GK (no Mathematics)", () => {
    const ota = getSyllabusById("cds-ota");
    expect(ota).toBeDefined();
    expect(ota!.papers).toHaveLength(2);
    expect(ota!.papers.map((p) => p.name).join(" ")).not.toMatch(/Mathematics/);
    expect(ota!.applies_to_rule_ids).toEqual(
      expect.arrayContaining(["cds-2-2026-ota-men", "cds-2-2026-ota-women"]),
    );
  });

  it("NDA GAT carries the published weightages", () => {
    const nda = getSyllabusById("nda")!;
    const gat = nda.papers.find((p) => p.name.includes("General Ability"))!;
    const physics = gat.subjects.find((s) => s.name.includes("Physics"))!;
    expect(physics.weightage).toMatch(/25%/);
  });
});

describe("topic progress", () => {
  const nda = () => getSyllabusById("nda")!;

  it("topicKey is stable under topic reordering (name-based, not index-based)", () => {
    const key = topicKey("nda", "Paper I — Mathematics", "Algebra", "Logarithms and their applications");
    expect(key).toBe(
      "nda|Paper I — Mathematics|Algebra|Logarithms and their applications",
    );
  });

  it("toggleTopic flips on and off without mutating the original", () => {
    const empty: TopicProgress = {};
    const on = toggleTopic(empty, "k1");
    expect(on).toEqual({ k1: true });
    expect(empty).toEqual({});
    const off = toggleTopic(on, "k1");
    expect(off).toEqual({});
    expect(on).toEqual({ k1: true });
  });

  it("subjectStats and syllabusStats count correctly", () => {
    const s = nda();
    const paper = s.papers[0];
    const subject = paper.subjects[0];
    let progress: TopicProgress = {};
    expect(subjectStats(s.id, paper.name, subject, progress).done).toBe(0);

    progress = toggleTopic(progress, topicKey(s.id, paper.name, subject.name, subject.topics[0]));
    progress = toggleTopic(progress, topicKey(s.id, paper.name, subject.name, subject.topics[1]));

    const stats = subjectStats(s.id, paper.name, subject, progress);
    expect(stats.done).toBe(2);
    expect(stats.total).toBe(subject.topics.length);

    const overall = syllabusStats(s, progress);
    expect(overall.done).toBe(2);
    expect(overall.total).toBeGreaterThan(50); // NDA has a large topic tree
    expect(overall.percent).toBe(Math.round((2 / overall.total) * 100));
  });

  it("progress for one syllabus never leaks into another (keys are namespaced)", () => {
    const s = nda();
    const paper = s.papers[0];
    const subject = paper.subjects[0];
    const progress = toggleTopic({}, topicKey("cds", paper.name, subject.name, subject.topics[0]));
    expect(subjectStats(s.id, paper.name, subject, progress).done).toBe(0);
  });
});

describe("re-verification badge logic", () => {
  it("computes days since verification and flags stale entries", () => {
    const fresh = { last_verified: "2026-07-11" };
    expect(daysSinceVerified(fresh, new Date(Date.UTC(2026, 6, 11)))).toBe(0);
    expect(daysSinceVerified(fresh, new Date(Date.UTC(2026, 6, 21)))).toBe(10);
    const nextCycle = new Date(Date.UTC(2027, 2, 1));
    expect(daysSinceVerified(fresh, nextCycle)).toBeGreaterThan(STALE_AFTER_DAYS);
  });
});
