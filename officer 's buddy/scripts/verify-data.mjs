#!/usr/bin/env node
// Manual re-verification workflow for sourced configs (eligibility rules,
// syllabi, resources and exam patterns). Official rules change every
// notification cycle, so each entry carries last_verified; this tool shows
// staleness and stamps entries you have manually re-checked against source_url.
//
// src/config/questions.json is deliberately absent: it holds authored practice
// questions, not sourced exam rules, so it has no last_verified to age. Its
// honesty invariant (a PYQ needs a year plus a citation) is enforced by vitest.
//
//   node scripts/verify-data.mjs --list          show all entries with age & status
//   node scripts/verify-data.mjs --stale         show only entries needing re-verification
//   node scripts/verify-data.mjs --mark <id>     stamp <id> as verified today (AFTER a
//                                                human re-checks it against source_url)

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STALE_AFTER_DAYS = 180;

const FILES = [
  { path: join(ROOT, "src/config/eligibility-rules.json"), key: "rules", kind: "eligibility" },
  { path: join(ROOT, "src/config/syllabus.json"), key: "syllabi", kind: "syllabus" },
  { path: join(ROOT, "src/config/resources.json"), key: "resources", kind: "resources" },
  { path: join(ROOT, "src/config/exam-patterns.json"), key: "patterns", kind: "exam-pattern" },
];

function ageInDays(iso) {
  return Math.max(0, Math.round((Date.now() - new Date(`${iso}T00:00:00Z`)) / 86_400_000));
}

function loadAll() {
  return FILES.map((f) => ({ ...f, doc: JSON.parse(readFileSync(f.path, "utf8")) }));
}

const arg = process.argv[2];
const id = process.argv[3];

if (arg === "--list" || arg === "--stale") {
  for (const file of loadAll()) {
    console.log(`\n== ${file.kind} (${file.path.replace(ROOT, "").replace(/\\/g, "/")}) ==`);
    for (const entry of file.doc[file.key]) {
      const age = ageInDays(entry.last_verified);
      const stale = age > STALE_AFTER_DAYS;
      if (arg === "--stale" && !stale) continue;
      const flag = stale ? "STALE " : "ok    ";
      console.log(
        `${flag} ${entry.id.padEnd(28)} verified ${entry.last_verified} (${age}d ago)  ${entry.source_url ?? entry.source_link}`,
      );
    }
  }
  console.log(`\nEntries older than ${STALE_AFTER_DAYS} days are STALE — re-check them against their source_url, then run: node scripts/verify-data.mjs --mark <id>`);
} else if (arg === "--mark" && id) {
  const today = new Date().toISOString().slice(0, 10);
  let found = false;
  for (const file of loadAll()) {
    const entry = file.doc[file.key].find((e) => e.id === id);
    if (!entry) continue;
    found = true;
    entry.last_verified = today;
    writeFileSync(file.path, JSON.stringify(file.doc, null, 2) + "\n");
    console.log(`Marked '${id}' as verified ${today} in ${file.kind} config.`);
    console.log(`Reminder: only do this after manually re-checking against:\n  ${entry.source_url ?? entry.source_link}`);
  }
  if (!found) {
    console.error(`No entry with id '${id}' found in any config.`);
    process.exit(1);
  }
} else {
  console.log("Usage: node scripts/verify-data.mjs --list | --stale | --mark <id>");
  process.exit(1);
}
