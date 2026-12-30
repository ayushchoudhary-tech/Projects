// Single access point for the rules config so the engine itself stays pure
// and the JSON can later be swapped for an API/database without touching
// callers.

import rulesJson from "@/config/eligibility-rules.json";
import type { ExamRule } from "./types";

export function getExamRules(): ExamRule[] {
  return rulesJson.rules as ExamRule[];
}
