// ---------------------------------------------------------------------------
// Eligibility engine — shared types
// Profile shape captured at signup + rule shape stored in
// src/config/eligibility-rules.json. Every rule carries source_url and
// last_verified so data stays auditable (official rules change yearly).
// ---------------------------------------------------------------------------

export type Gender = "male" | "female";

export type MaritalStatus =
  | "unmarried"
  | "married"
  | "issueless_widow"
  | "issueless_divorcee";

export type Nationality = "indian" | "nepal" | "other";

/** Reservation category — used only for age relaxations where an exam grants them. */
export type Category = "general" | "ews" | "obc" | "sc" | "st";

/** Ordered ladder — the engine compares levels by rank, see LEVEL_RANK. */
export type EducationLevel =
  | "below_10th"
  | "10th"
  | "12th_appearing"
  | "12th"
  | "graduate_appearing"
  | "graduate"
  | "postgraduate";

export interface EducationProfile {
  level: EducationLevel;
  /** Degree (completed or pursuing) is BE/BTech or equivalent engineering degree. */
  isEngineeringDegree?: boolean;
  /** Studied Physics AND Mathematics at 10+2 level. */
  hasPhysicsAndMaths12th?: boolean;
  /** Aggregate % in Physics+Chemistry+Maths at 10+2 (where applicable). */
  pcmPercentage?: number;
  /** Aggregate % (or CGPA converted to %) in the degree. */
  degreePercentage?: number;
  /** Appeared in JEE (Main) — required for Army TES shortlisting. */
  appearedJeeMains?: boolean;
}

export interface UserProfile {
  name: string;
  /** ISO date string yyyy-mm-dd. Cutoffs are date-specific, never plain age. */
  dob: string;
  gender: Gender;
  maritalStatus: MaritalStatus;
  nationality: Nationality;
  category: Category;
  education: EducationProfile;
  /** Serving soldier in the Indian Army (needed for ACC entry). */
  isServingSoldier?: boolean;
  yearsOfService?: number;
  /** Gainfully employed (Territorial Army requirement). */
  isGainfullyEmployed?: boolean;
  /** State/UT of domicile — reserved for state-quota rules in later loops. */
  state?: string;
  /** Optional physical/medical flags for later loops. */
  physicalFlags?: string[];
}

// --- Rule types -------------------------------------------------------------

/**
 * Age is expressed exactly the way official notifications express it:
 * either an explicit date-of-birth window ("born not earlier than X and not
 * later than Y") or an age range as on a specific date.
 */
export type AgeRule =
  | {
      type: "dob_window";
      /** Earliest acceptable DOB (inclusive) — "born not earlier than". */
      born_on_or_after: string;
      /** Latest acceptable DOB (inclusive) — "born not later than". */
      born_on_or_before: string;
      description: string;
    }
  | {
      type: "age_range";
      min_years: number;
      max_years: number;
      /** Date on which the age is computed, from the notification. */
      as_on: string;
      description: string;
    };

export interface AgeRelaxation {
  category: Category;
  extra_years: number;
}

export interface EducationRule {
  min_level: EducationLevel;
  requires_engineering_degree?: boolean;
  requires_physics_and_maths_12th?: boolean;
  min_pcm_percentage?: number;
  min_degree_percentage?: number;
  requires_jee_mains?: boolean;
  description: string;
}

export interface ExamRule {
  id: string;
  /** Exam / notification name, e.g. "UPSC CDS (II) 2026". */
  exam: string;
  /** Specific entry within the exam, e.g. "Indian Military Academy (IMA)". */
  entry: string;
  organization:
    | "indian_army"
    | "indian_navy"
    | "indian_air_force"
    | "territorial_army"
    | "capf_ssc";
  conducting_body: string;
  /** Official page/PDF this rule was taken from. */
  source_url: string;
  /** Date the rule set was last checked against the source (yyyy-mm-dd). */
  last_verified: string;
  /** Caveats about verification, e.g. figures pending re-check against PDF. */
  verification_note?: string;
  age: AgeRule;
  age_relaxations?: AgeRelaxation[];
  gender_allowed: Gender[];
  marital_status_allowed: MaritalStatus[];
  nationality_allowed: Nationality[];
  education: EducationRule;
  requires_serving_soldier?: boolean;
  min_service_years?: number;
  requires_gainful_employment?: boolean;
  /** Entry closed to serving regular-forces personnel (Territorial Army). */
  disallow_serving_soldier?: boolean;
  notes?: string[];
}

// --- Engine output ----------------------------------------------------------

export interface EligibilityCheck {
  criterion:
    | "age"
    | "gender"
    | "marital_status"
    | "nationality"
    | "education"
    | "service";
  passed: boolean;
  detail: string;
}

export interface EligibilityResult {
  ruleId: string;
  exam: string;
  entry: string;
  eligible: boolean;
  /** Human-readable reasons. Failures for ineligible; met-criteria summary for eligible. */
  reasons: string[];
  /** Every criterion evaluated, pass or fail — full transparency. */
  checks: EligibilityCheck[];
  source_url: string;
  last_verified: string;
  verification_note?: string;
  notes?: string[];
}
