// ---------------------------------------------------------------------------
// Eligibility engine — pure functions only. No I/O, no framework imports,
// so it is unit-testable and portable (web today, React Native later).
// ---------------------------------------------------------------------------

import type {
  AgeRule,
  EducationLevel,
  EligibilityCheck,
  EligibilityResult,
  ExamRule,
  UserProfile,
} from "./types";

const LEVEL_RANK: Record<EducationLevel, number> = {
  below_10th: 0,
  "10th": 1,
  "12th_appearing": 2,
  "12th": 3,
  graduate_appearing: 4,
  graduate: 5,
  postgraduate: 6,
};

export const LEVEL_LABEL: Record<EducationLevel, string> = {
  below_10th: "Below Class 10",
  "10th": "Class 10 (Matriculation)",
  "12th_appearing": "Class 12 (appearing)",
  "12th": "Class 12 passed",
  graduate_appearing: "Graduation (final year)",
  graduate: "Graduate",
  postgraduate: "Postgraduate",
};

/** Parse yyyy-mm-dd as a UTC date to avoid timezone drift on cutoff boundaries. */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) throw new Error(`Invalid ISO date: ${iso}`);
  return new Date(Date.UTC(y, m - 1, d));
}

/** Completed years of age on a given date. */
export function ageOn(dobIso: string, onIso: string): number {
  const dob = parseISODate(dobIso);
  const on = parseISODate(onIso);
  let years = on.getUTCFullYear() - dob.getUTCFullYear();
  const beforeBirthday =
    on.getUTCMonth() < dob.getUTCMonth() ||
    (on.getUTCMonth() === dob.getUTCMonth() &&
      on.getUTCDate() < dob.getUTCDate());
  if (beforeBirthday) years -= 1;
  return years;
}

function formatDate(iso: string): string {
  return parseISODate(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function checkAge(profile: UserProfile, rule: ExamRule): EligibilityCheck {
  const relaxation =
    rule.age_relaxations?.find((r) => r.category === profile.category)
      ?.extra_years ?? 0;
  const age: AgeRule = rule.age;

  if (age.type === "dob_window") {
    // A relaxation on the upper age limit admits candidates born earlier,
    // i.e. it shifts born_on_or_after back by extra_years.
    const earliest = parseISODate(age.born_on_or_after);
    if (relaxation > 0) {
      earliest.setUTCFullYear(earliest.getUTCFullYear() - relaxation);
    }
    const dob = parseISODate(profile.dob);
    const latest = parseISODate(age.born_on_or_before);
    const passed = dob >= earliest && dob <= latest;
    const windowText = `born between ${formatDate(
      earliest.toISOString().slice(0, 10),
    )} and ${formatDate(age.born_on_or_before)}${
      relaxation > 0
        ? ` (includes ${relaxation}-year relaxation for ${profile.category.toUpperCase()})`
        : ""
    }`;
    return {
      criterion: "age",
      passed,
      detail: passed
        ? `Date of birth ${formatDate(profile.dob)} is within the required window (${windowText}).`
        : `Date of birth ${formatDate(profile.dob)} is outside the required window (${windowText}).`,
    };
  }

  const maxYears = age.max_years + relaxation;
  const years = ageOn(profile.dob, age.as_on);
  const passed = years >= age.min_years && years <= maxYears;
  const rangeText = `${age.min_years}–${maxYears} years as on ${formatDate(
    age.as_on,
  )}${
    relaxation > 0
      ? ` (includes ${relaxation}-year relaxation for ${profile.category.toUpperCase()})`
      : ""
  }`;
  return {
    criterion: "age",
    passed,
    detail: passed
      ? `Age ${years} is within the required ${rangeText}.`
      : `Age ${years} is outside the required ${rangeText}.`,
  };
}

function checkGender(profile: UserProfile, rule: ExamRule): EligibilityCheck {
  const passed = rule.gender_allowed.includes(profile.gender);
  return {
    criterion: "gender",
    passed,
    detail: passed
      ? `Entry is open to ${profile.gender} candidates.`
      : `Entry is open to ${rule.gender_allowed.join(" and ")} candidates only.`,
  };
}

function checkMarital(profile: UserProfile, rule: ExamRule): EligibilityCheck {
  const passed = rule.marital_status_allowed.includes(profile.maritalStatus);
  const allowed = rule.marital_status_allowed
    .map((s) => s.replace(/_/g, " "))
    .join(", ");
  return {
    criterion: "marital_status",
    passed,
    detail: passed
      ? `Marital status (${profile.maritalStatus.replace(/_/g, " ")}) is permitted.`
      : `Only the following marital status is permitted: ${allowed}. Your profile says ${profile.maritalStatus.replace(/_/g, " ")}.`,
  };
}

function checkNationality(
  profile: UserProfile,
  rule: ExamRule,
): EligibilityCheck {
  const passed = rule.nationality_allowed.includes(profile.nationality);
  return {
    criterion: "nationality",
    passed,
    detail: passed
      ? `Nationality requirement met.`
      : `This entry requires nationality: ${rule.nationality_allowed.join(
          " or ",
        )}. Some entries admit persons of Indian origin with a Certificate of Eligibility — check the official notification.`,
  };
}

function checkEducation(
  profile: UserProfile,
  rule: ExamRule,
): EligibilityCheck {
  const edu = rule.education;
  const failures: string[] = [];

  if (LEVEL_RANK[profile.education.level] < LEVEL_RANK[edu.min_level]) {
    failures.push(
      `requires ${LEVEL_LABEL[edu.min_level]} or higher (your profile: ${LEVEL_LABEL[profile.education.level]})`,
    );
  }
  if (edu.requires_engineering_degree && !profile.education.isEngineeringDegree) {
    failures.push("requires an engineering degree (BE/BTech or equivalent)");
  }
  if (
    edu.requires_physics_and_maths_12th &&
    !profile.education.hasPhysicsAndMaths12th
  ) {
    failures.push("requires Physics and Mathematics at 10+2 level");
  }
  if (
    edu.min_pcm_percentage !== undefined &&
    (profile.education.pcmPercentage ?? 0) < edu.min_pcm_percentage
  ) {
    failures.push(
      `requires at least ${edu.min_pcm_percentage}% in PCM at 10+2 (your profile: ${
        profile.education.pcmPercentage ?? "not provided"
      })`,
    );
  }
  if (
    edu.min_degree_percentage !== undefined &&
    (profile.education.degreePercentage ?? 0) < edu.min_degree_percentage
  ) {
    failures.push(
      `requires at least ${edu.min_degree_percentage}% in the degree (your profile: ${
        profile.education.degreePercentage ?? "not provided"
      })`,
    );
  }
  if (edu.requires_jee_mains && !profile.education.appearedJeeMains) {
    failures.push("requires appearance in JEE (Main)");
  }

  const passed = failures.length === 0;
  return {
    criterion: "education",
    passed,
    detail: passed
      ? `Educational qualification met: ${edu.description}`
      : `Educational qualification not met — ${failures.join("; ")}.`,
  };
}

function checkService(profile: UserProfile, rule: ExamRule): EligibilityCheck | null {
  const failures: string[] = [];
  if (rule.requires_serving_soldier && !profile.isServingSoldier) {
    failures.push("open only to serving soldiers of the Indian Army");
  }
  if (
    rule.requires_serving_soldier &&
    profile.isServingSoldier &&
    rule.min_service_years !== undefined &&
    (profile.yearsOfService ?? 0) < rule.min_service_years
  ) {
    failures.push(
      `requires at least ${rule.min_service_years} years of service (your profile: ${profile.yearsOfService ?? 0})`,
    );
  }
  if (rule.disallow_serving_soldier && profile.isServingSoldier) {
    failures.push("not open to serving members of the regular forces");
  }
  if (rule.requires_gainful_employment && !profile.isGainfullyEmployed) {
    failures.push("requires the candidate to be gainfully employed");
  }

  const applicable =
    rule.requires_serving_soldier ||
    rule.disallow_serving_soldier ||
    rule.requires_gainful_employment;
  if (!applicable) return null;

  const passed = failures.length === 0;
  return {
    criterion: "service",
    passed,
    detail: passed
      ? "Service/employment conditions met."
      : `Service/employment conditions not met — ${failures.join("; ")}.`,
  };
}

/**
 * Pure eligibility check: evaluates one profile against every exam rule.
 * Returns one result per rule with per-criterion checks and human-readable
 * reasons (failure reasons when ineligible, met-criteria summary when eligible).
 */
export function checkEligibility(
  profile: UserProfile,
  examRulesList: ExamRule[],
): EligibilityResult[] {
  return examRulesList.map((rule) => {
    const checks: EligibilityCheck[] = [
      checkAge(profile, rule),
      checkGender(profile, rule),
      checkMarital(profile, rule),
      checkNationality(profile, rule),
      checkEducation(profile, rule),
    ];
    const service = checkService(profile, rule);
    if (service) checks.push(service);

    const eligible = checks.every((c) => c.passed);
    const reasons = eligible
      ? checks.map((c) => c.detail)
      : checks.filter((c) => !c.passed).map((c) => c.detail);

    return {
      ruleId: rule.id,
      exam: rule.exam,
      entry: rule.entry,
      eligible,
      reasons,
      checks,
      source_url: rule.source_url,
      last_verified: rule.last_verified,
      verification_note: rule.verification_note,
      notes: rule.notes,
    };
  });
}

/** Eligible entries first (stable within each group) — for the results screen. */
export function sortByEligibility(
  results: EligibilityResult[],
): EligibilityResult[] {
  return [...results].sort(
    (a, b) => Number(b.eligible) - Number(a.eligible),
  );
}
