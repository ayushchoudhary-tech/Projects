import resourcesJson from "@/config/resources.json";
import type { ExamSyllabus } from "@/modules/syllabus/types";
import type { Resource } from "./types";

export function getResources(): Resource[] {
  return resourcesJson.resources as Resource[];
}

/** Controlled topic vocabulary — every resource tag and every syllabus subject maps here. */
export const TAG_LABELS: Record<string, string> = {
  maths: "Maths",
  english: "English",
  gk: "General Knowledge",
  "current-affairs": "Current Affairs",
  physics: "Physics",
  chemistry: "Chemistry",
  "general-science": "General Science",
  history: "History",
  geography: "Geography",
  reasoning: "Reasoning & Aptitude",
  "military-aptitude": "Military Aptitude",
  ssb: "SSB Interview",
  jee: "JEE (Main)",
  engineering: "Engineering (EKT)",
  pyq: "Previous Year Papers",
  "official-info": "Official Portals",
};

/**
 * Maps a syllabus subject name (from syllabus.json) to resource topic tags,
 * so every syllabus subject is filterable in the resource library.
 */
export function tagsForSyllabusSubject(subjectName: string): string[] {
  const n = subjectName.toLowerCase();
  const tags: string[] = [];
  if (
    /\b(algebra|matrices|trigonometry|geometry|calculus|vector|statistics|arithmetic|mensuration|math\w*|numerical)\b/.test(
      n,
    )
  ) {
    tags.push("maths");
  }
  if (/english/.test(n)) tags.push("english");
  if (/physics/.test(n)) tags.push("physics");
  if (/chemistry/.test(n)) tags.push("chemistry");
  if (/general science|science and mathematical/.test(n)) tags.push("general-science");
  if (/history|freedom/.test(n)) tags.push("history");
  if (/geography/.test(n)) tags.push("geography");
  if (/current events|current & general|awareness/.test(n)) tags.push("current-affairs", "gk");
  if (/general knowledge/.test(n)) tags.push("gk");
  if (/reasoning|mental ability|intelligence/.test(n)) tags.push("reasoning");
  if (/military aptitude/.test(n)) tags.push("military-aptitude");
  if (/engineering|specialised branch/.test(n)) tags.push("engineering");
  if (/jee|preparation pointer/.test(n)) tags.push("jee", "ssb");
  if (/academic content/.test(n)) tags.push("maths", "general-science");
  if (/hindi/.test(n)) tags.push("english");
  return [...new Set(tags)];
}

/**
 * Union of topic tags across every subject of an exam's syllabus — powers the
 * exam-level view (/resources?exam=<syllabusId>).
 */
export function tagsForSyllabus(syllabus: ExamSyllabus): string[] {
  const tags = new Set<string>();
  for (const paper of syllabus.papers) {
    for (const subject of paper.subjects) {
      for (const tag of tagsForSyllabusSubject(subject.name)) tags.add(tag);
    }
  }
  return [...tags];
}
