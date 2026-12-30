import { describe, expect, it } from "vitest";
import {
  ageOn,
  checkEligibility,
  sortByEligibility,
} from "../engine";
import { getExamRules } from "../rules";
import type { UserProfile } from "../types";

const rules = getExamRules();
const byId = (id: string) => {
  const r = rules.find((r) => r.id === id);
  if (!r) throw new Error(`Rule not found in config: ${id}`);
  return r;
};

/** A typical NDA-ready aspirant; tests override single fields from here. */
function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    name: "Test Aspirant",
    dob: "2009-06-15",
    gender: "male",
    maritalStatus: "unmarried",
    nationality: "indian",
    category: "general",
    education: {
      level: "12th",
      hasPhysicsAndMaths12th: true,
      pcmPercentage: 75,
      appearedJeeMains: true,
    },
    ...overrides,
  };
}

function resultFor(profile: UserProfile, ruleId: string) {
  const res = checkEligibility(profile, [byId(ruleId)]);
  return res[0];
}

describe("ageOn", () => {
  it("counts completed years only", () => {
    expect(ageOn("2003-07-02", "2026-07-01")).toBe(22);
    expect(ageOn("2003-07-02", "2026-07-02")).toBe(23);
    expect(ageOn("2003-07-01", "2026-07-01")).toBe(23);
  });
});

describe("config integrity (data policy)", () => {
  it("every rule has an official source_url and last_verified date", () => {
    const officialHosts = [
      "upsc.gov.in",
      "joinindianarmy.nic.in",
      "indianairforce.nic.in",
      "joinindiannavy.gov.in",
      "ssc.gov.in",
      "territorialarmy.in",
    ];
    for (const rule of rules) {
      const host = new URL(rule.source_url).hostname.replace(/^www\./, "");
      expect(officialHosts, `${rule.id} must cite an official source`).toContain(host);
      expect(rule.last_verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});

describe("boundary ages (date-specific, not age-specific)", () => {
  it("NDA: born exactly on the earliest allowed date is eligible", () => {
    const r = resultFor(makeProfile({ dob: "2008-01-01" }), "nda-2-2026-army");
    expect(r.eligible).toBe(true);
  });

  it("NDA: born exactly on the latest allowed date is eligible", () => {
    const r = resultFor(makeProfile({ dob: "2011-01-01" }), "nda-2-2026-army");
    expect(r.eligible).toBe(true);
  });

  it("NDA: born one day before the window fails on age only", () => {
    const r = resultFor(makeProfile({ dob: "2007-12-31" }), "nda-2-2026-army");
    expect(r.eligible).toBe(false);
    const failed = r.checks.filter((c) => !c.passed);
    expect(failed).toHaveLength(1);
    expect(failed[0].criterion).toBe("age");
  });

  it("NDA: born one day after the window fails on age", () => {
    const r = resultFor(makeProfile({ dob: "2011-01-02" }), "nda-2-2026-army");
    expect(r.eligible).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/outside the required window/);
  });

  it("Territorial Army: exactly 18 and exactly 42 on the reference date pass", () => {
    const base = makeProfile({
      maritalStatus: "married",
      isGainfullyEmployed: true,
      education: { level: "graduate" },
    });
    // 18th birthday on the as_on date (2026-05-19)
    expect(resultFor({ ...base, dob: "2008-05-19" }, "ta-officer-2026").eligible).toBe(true);
    // turns 43 the day after the as_on date → still 42 on it
    expect(resultFor({ ...base, dob: "1983-05-20" }, "ta-officer-2026").eligible).toBe(true);
    // 43 on the as_on date → out
    expect(resultFor({ ...base, dob: "1983-05-19" }, "ta-officer-2026").eligible).toBe(false);
  });
});

describe("marital status restrictions", () => {
  it("married NDA applicant is rejected with a marital-status reason", () => {
    const r = resultFor(makeProfile({ maritalStatus: "married" }), "nda-2-2026-army");
    expect(r.eligible).toBe(false);
    const marital = r.checks.find((c) => c.criterion === "marital_status");
    expect(marital?.passed).toBe(false);
    expect(r.reasons.some((reason) => /marital/i.test(reason) || /unmarried/i.test(reason))).toBe(true);
  });

  it("issueless widow is eligible for CDS OTA (Women) but not CDS IMA", () => {
    const widow = makeProfile({
      gender: "female",
      dob: "2004-01-01",
      maritalStatus: "issueless_widow",
      education: { level: "graduate" },
    });
    expect(resultFor(widow, "cds-2-2026-ota-women").eligible).toBe(true);
    expect(resultFor(widow, "cds-2-2026-ima").eligible).toBe(false);
  });
});

describe("nationality", () => {
  it("foreign national fails NDA with a nationality reason", () => {
    const r = resultFor(makeProfile({ nationality: "other" }), "nda-2-2026-army");
    expect(r.eligible).toBe(false);
    const nat = r.checks.find((c) => c.criterion === "nationality");
    expect(nat?.passed).toBe(false);
  });

  it("subject of Nepal is eligible for NDA (per notification)", () => {
    const r = resultFor(makeProfile({ nationality: "nepal" }), "nda-2-2026-army");
    expect(r.eligible).toBe(true);
  });
});

describe("educational qualification", () => {
  it("10th-pass candidate is under-qualified for CDS IMA", () => {
    const r = resultFor(
      makeProfile({ dob: "2004-01-01", education: { level: "10th" } }),
      "cds-2-2026-ima",
    );
    expect(r.eligible).toBe(false);
    const edu = r.checks.find((c) => c.criterion === "education");
    expect(edu?.passed).toBe(false);
    expect(edu?.detail).toMatch(/requires Graduation/i);
  });

  it("NDA Air Force wing requires Physics & Maths at 10+2", () => {
    const arts = makeProfile({
      education: { level: "12th", hasPhysicsAndMaths12th: false },
    });
    expect(resultFor(arts, "nda-2-2026-af-navy").eligible).toBe(false);
    expect(resultFor(arts, "nda-2-2026-army").eligible).toBe(true);
  });

  it("TES rejects a candidate who did not appear in JEE (Main)", () => {
    const r = resultFor(
      makeProfile({
        dob: "2009-06-15",
        education: {
          level: "12th",
          hasPhysicsAndMaths12th: true,
          pcmPercentage: 75,
          appearedJeeMains: false,
        },
      }),
      "tes-56-2026",
    );
    expect(r.eligible).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/JEE/);
  });

  it("TES rejects PCM aggregate below 60%", () => {
    const r = resultFor(
      makeProfile({
        education: {
          level: "12th",
          hasPhysicsAndMaths12th: true,
          pcmPercentage: 59.9,
          appearedJeeMains: true,
        },
      }),
      "tes-56-2026",
    );
    expect(r.eligible).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/60%/);
  });

  it("CDS INA requires an engineering degree", () => {
    const plainGrad = makeProfile({
      dob: "2004-01-01",
      education: { level: "graduate", isEngineeringDegree: false },
    });
    const engineer = makeProfile({
      dob: "2004-01-01",
      education: { level: "graduate", isEngineeringDegree: true },
    });
    expect(resultFor(plainGrad, "cds-2-2026-ina").eligible).toBe(false);
    expect(resultFor(engineer, "cds-2-2026-ina").eligible).toBe(true);
  });
});

describe("gender-specific entries", () => {
  it("female candidate: CDS IMA closed, CDS OTA (Women) open", () => {
    const her = makeProfile({
      gender: "female",
      dob: "2004-01-01",
      education: { level: "graduate" },
    });
    expect(resultFor(her, "cds-2-2026-ima").eligible).toBe(false);
    expect(
      resultFor(her, "cds-2-2026-ima").checks.find((c) => c.criterion === "gender")?.passed,
    ).toBe(false);
    expect(resultFor(her, "cds-2-2026-ota-women").eligible).toBe(true);
  });
});

describe("service and employment rules", () => {
  it("ACC is closed to civilians and to soldiers with under 2 years of service", () => {
    const civilian = makeProfile({ dob: "2003-01-01" });
    expect(resultFor(civilian, "acc-2026").eligible).toBe(false);

    const juniorSoldier = makeProfile({
      dob: "2003-01-01",
      isServingSoldier: true,
      yearsOfService: 1,
    });
    const r = resultFor(juniorSoldier, "acc-2026");
    expect(r.eligible).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/2 years/);

    const soldier = makeProfile({
      dob: "2003-01-01",
      isServingSoldier: true,
      yearsOfService: 3,
    });
    expect(resultFor(soldier, "acc-2026").eligible).toBe(true);
  });

  it("Territorial Army requires gainful employment and excludes serving soldiers", () => {
    const unemployed = makeProfile({
      dob: "1995-01-01",
      education: { level: "graduate" },
      isGainfullyEmployed: false,
    });
    expect(resultFor(unemployed, "ta-officer-2026").eligible).toBe(false);

    const servingSoldier = makeProfile({
      dob: "1995-01-01",
      education: { level: "graduate" },
      isGainfullyEmployed: true,
      isServingSoldier: true,
    });
    expect(resultFor(servingSoldier, "ta-officer-2026").eligible).toBe(false);
  });
});

describe("category age relaxations", () => {
  it("SSC GD: OBC candidate too old for general window passes with +3 years relaxation", () => {
    // Born 2000-06-01 → outside general window (02 Jan 2003+) but inside OBC window (02 Jan 2000+)
    const general = makeProfile({ dob: "2000-06-01", education: { level: "10th" } });
    expect(resultFor(general, "ssc-gd-2026").eligible).toBe(false);

    const obc = makeProfile({
      dob: "2000-06-01",
      category: "obc",
      education: { level: "10th" },
    });
    const r = resultFor(obc, "ssc-gd-2026");
    expect(r.eligible).toBe(true);

    // ...but SC/ST +5 window does not rescue someone born before even that
    const tooOld = makeProfile({
      dob: "1997-06-01",
      category: "st",
      education: { level: "10th" },
    });
    expect(resultFor(tooOld, "ssc-gd-2026").eligible).toBe(false);
  });

  it("UPSC NDA grants no relaxation regardless of category", () => {
    const r = resultFor(
      makeProfile({ dob: "2006-06-01", category: "st" }),
      "nda-2-2026-army",
    );
    expect(r.eligible).toBe(false);
  });
});

describe("deliverable check: full profile → explained list", () => {
  it("a 17-year-old unmarried PCM student gets NDA (both wings) and TES, with reasons for every rejection", () => {
    const aspirant = makeProfile({
      dob: "2009-03-10",
      education: {
        level: "12th",
        hasPhysicsAndMaths12th: true,
        pcmPercentage: 78,
        appearedJeeMains: true,
      },
    });
    const results = sortByEligibility(checkEligibility(aspirant, rules));

    const eligibleIds = results.filter((r) => r.eligible).map((r) => r.ruleId);
    expect(eligibleIds).toEqual(
      expect.arrayContaining(["nda-2-2026-army", "nda-2-2026-af-navy", "tes-56-2026"]),
    );
    // Too young / under-qualified for the graduate entries:
    expect(eligibleIds).not.toContain("cds-2-2026-ima");
    expect(eligibleIds).not.toContain("afcat-2-2026-flying");

    // Every rejection carries at least one human-readable reason.
    for (const r of results.filter((r) => !r.eligible)) {
      expect(r.reasons.length).toBeGreaterThan(0);
      for (const reason of r.reasons) expect(reason.length).toBeGreaterThan(10);
    }

    // Eligible entries come first.
    const firstIneligible = results.findIndex((r) => !r.eligible);
    const lastEligible = results.map((r) => r.eligible).lastIndexOf(true);
    expect(lastEligible).toBeLessThan(firstIneligible);
  });

  it("a 22-year-old married female graduate sees TA as eligible and NDA/CDS rejections explained", () => {
    const her = makeProfile({
      name: "Priya",
      dob: "2004-02-20",
      gender: "female",
      maritalStatus: "married",
      isGainfullyEmployed: true,
      education: { level: "graduate", degreePercentage: 66 },
    });
    const results = checkEligibility(her, rules);
    const ta = results.find((r) => r.ruleId === "ta-officer-2026");
    expect(ta?.eligible).toBe(true);

    const ota = results.find((r) => r.ruleId === "cds-2-2026-ota-women");
    expect(ota?.eligible).toBe(false);
    expect(ota?.checks.find((c) => c.criterion === "marital_status")?.passed).toBe(false);
  });
});
