"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signup } from "@/modules/auth/storage";
import type {
  Category,
  EducationLevel,
  Gender,
  MaritalStatus,
  Nationality,
  UserProfile,
} from "@/modules/eligibility-engine/types";

const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim",
  "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal", "Andaman & Nicobar", "Chandigarh",
  "Dadra & Nagar Haveli and Daman & Diu", "Delhi", "Jammu & Kashmir",
  "Ladakh", "Lakshadweep", "Puducherry",
];

const inputCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-600";
const labelCls = "block text-xs font-semibold text-zinc-600 mb-1 mt-4";
const sectionCls =
  "text-sm font-bold text-emerald-900 border-b border-emerald-200 pb-1 mt-8 first:mt-0";

export default function SignupPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // account
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // personal
  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<Gender>("male");
  const [maritalStatus, setMaritalStatus] = useState<MaritalStatus>("unmarried");
  const [nationality, setNationality] = useState<Nationality>("indian");
  const [category, setCategory] = useState<Category>("general");
  const [state, setState] = useState("");
  // education
  const [level, setLevel] = useState<EducationLevel>("12th");
  const [isEngineeringDegree, setIsEngineeringDegree] = useState(false);
  const [hasPhysicsAndMaths12th, setHasPhysicsAndMaths12th] = useState(false);
  const [pcmPercentage, setPcmPercentage] = useState("");
  const [degreePercentage, setDegreePercentage] = useState("");
  const [appearedJeeMains, setAppearedJeeMains] = useState(false);
  // service / employment
  const [isServingSoldier, setIsServingSoldier] = useState(false);
  const [yearsOfService, setYearsOfService] = useState("");
  const [isGainfullyEmployed, setIsGainfullyEmployed] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Please enter your full name.");
    if (!dob) return setError("Please select your date of birth — age cutoffs are date-specific.");

    const profile: UserProfile = {
      name: name.trim(),
      dob,
      gender,
      maritalStatus,
      nationality,
      category,
      state: state || undefined,
      education: {
        level,
        isEngineeringDegree,
        hasPhysicsAndMaths12th,
        pcmPercentage: pcmPercentage ? Number(pcmPercentage) : undefined,
        degreePercentage: degreePercentage ? Number(degreePercentage) : undefined,
        appearedJeeMains,
      },
      isServingSoldier,
      yearsOfService: yearsOfService ? Number(yearsOfService) : undefined,
      isGainfullyEmployed,
    };

    setBusy(true);
    const res = await signup(email, password, profile);
    setBusy(false);
    if (!res.ok) return setError(res.error ?? "Signup failed.");
    router.push("/eligibility");
  }

  const showDegreeFields =
    level === "graduate_appearing" || level === "graduate" || level === "postgraduate";
  const show12thFields = level !== "below_10th" && level !== "10th";

  return (
    <main className="flex-1 bg-zinc-50">
      <div className="max-w-md mx-auto px-5 py-8">
        <h1 className="text-2xl font-bold text-emerald-950">Create your profile</h1>
        <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
          Eligibility is checked against official notification rules, so exact
          details matter — especially your date of birth.
        </p>

        <form onSubmit={onSubmit} className="mt-6 pb-16">
          <h2 className={sectionCls}>Account</h2>
          <label className={labelCls} htmlFor="email">Email</label>
          <input id="email" type="email" required className={inputCls} value={email}
            onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          <label className={labelCls} htmlFor="password">Password (min 6 characters)</label>
          <input id="password" type="password" required minLength={6} className={inputCls}
            value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />

          <h2 className={sectionCls}>Personal details</h2>
          <label className={labelCls} htmlFor="name">Full name</label>
          <input id="name" type="text" required className={inputCls} value={name}
            onChange={(e) => setName(e.target.value)} autoComplete="name" />

          <label className={labelCls} htmlFor="dob">Date of birth</label>
          <input id="dob" type="date" required className={inputCls} value={dob}
            onChange={(e) => setDob(e.target.value)} />

          <label className={labelCls} htmlFor="gender">Gender</label>
          <select id="gender" className={inputCls} value={gender}
            onChange={(e) => setGender(e.target.value as Gender)}>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>

          <label className={labelCls} htmlFor="marital">Marital status</label>
          <select id="marital" className={inputCls} value={maritalStatus}
            onChange={(e) => setMaritalStatus(e.target.value as MaritalStatus)}>
            <option value="unmarried">Unmarried</option>
            <option value="married">Married</option>
            <option value="issueless_widow">Widow (issueless, not remarried)</option>
            <option value="issueless_divorcee">Divorcee (issueless, not remarried)</option>
          </select>

          <label className={labelCls} htmlFor="nationality">Nationality</label>
          <select id="nationality" className={inputCls} value={nationality}
            onChange={(e) => setNationality(e.target.value as Nationality)}>
            <option value="indian">Citizen of India</option>
            <option value="nepal">Subject of Nepal</option>
            <option value="other">Other</option>
          </select>

          <label className={labelCls} htmlFor="category">Category (for age relaxations where applicable)</label>
          <select id="category" className={inputCls} value={category}
            onChange={(e) => setCategory(e.target.value as Category)}>
            <option value="general">General / UR</option>
            <option value="ews">EWS</option>
            <option value="obc">OBC</option>
            <option value="sc">SC</option>
            <option value="st">ST</option>
          </select>

          <label className={labelCls} htmlFor="state">State / UT of domicile</label>
          <select id="state" className={inputCls} value={state}
            onChange={(e) => setState(e.target.value)}>
            <option value="">Select (optional)</option>
            {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>

          <h2 className={sectionCls}>Education</h2>
          <label className={labelCls} htmlFor="level">Highest qualification</label>
          <select id="level" className={inputCls} value={level}
            onChange={(e) => setLevel(e.target.value as EducationLevel)}>
            <option value="below_10th">Below Class 10</option>
            <option value="10th">Class 10 (Matriculation)</option>
            <option value="12th_appearing">Class 12 — appearing</option>
            <option value="12th">Class 12 — passed</option>
            <option value="graduate_appearing">Graduation — final year</option>
            <option value="graduate">Graduate</option>
            <option value="postgraduate">Postgraduate</option>
          </select>

          {show12thFields && (
            <>
              <label className="flex items-center gap-2 mt-4 text-sm text-zinc-700">
                <input type="checkbox" checked={hasPhysicsAndMaths12th}
                  onChange={(e) => setHasPhysicsAndMaths12th(e.target.checked)}
                  className="h-4 w-4 accent-emerald-700" />
                I studied Physics and Mathematics at 10+2 level
              </label>
              <label className={labelCls} htmlFor="pcm">PCM aggregate % at 10+2 (if applicable)</label>
              <input id="pcm" type="number" min={0} max={100} step="0.01" className={inputCls}
                value={pcmPercentage} onChange={(e) => setPcmPercentage(e.target.value)}
                placeholder="e.g. 72.5" />
              <label className="flex items-center gap-2 mt-4 text-sm text-zinc-700">
                <input type="checkbox" checked={appearedJeeMains}
                  onChange={(e) => setAppearedJeeMains(e.target.checked)}
                  className="h-4 w-4 accent-emerald-700" />
                I have appeared in JEE (Main)
              </label>
            </>
          )}

          {showDegreeFields && (
            <>
              <label className="flex items-center gap-2 mt-4 text-sm text-zinc-700">
                <input type="checkbox" checked={isEngineeringDegree}
                  onChange={(e) => setIsEngineeringDegree(e.target.checked)}
                  className="h-4 w-4 accent-emerald-700" />
                My degree is BE/BTech or equivalent engineering degree
              </label>
              <label className={labelCls} htmlFor="degpc">Degree % or CGPA converted to % </label>
              <input id="degpc" type="number" min={0} max={100} step="0.01" className={inputCls}
                value={degreePercentage} onChange={(e) => setDegreePercentage(e.target.value)}
                placeholder="e.g. 64" />
            </>
          )}

          <h2 className={sectionCls}>Service &amp; employment</h2>
          <label className="flex items-center gap-2 mt-4 text-sm text-zinc-700">
            <input type="checkbox" checked={isServingSoldier}
              onChange={(e) => setIsServingSoldier(e.target.checked)}
              className="h-4 w-4 accent-emerald-700" />
            I am a serving soldier of the Indian Army
          </label>
          {isServingSoldier && (
            <>
              <label className={labelCls} htmlFor="yos">Years of service</label>
              <input id="yos" type="number" min={0} max={30} className={inputCls}
                value={yearsOfService} onChange={(e) => setYearsOfService(e.target.value)} />
            </>
          )}
          <label className="flex items-center gap-2 mt-4 text-sm text-zinc-700">
            <input type="checkbox" checked={isGainfullyEmployed}
              onChange={(e) => setIsGainfullyEmployed(e.target.checked)}
              className="h-4 w-4 accent-emerald-700" />
            I am gainfully employed (required for Territorial Army)
          </label>

          {error && (
            <p className="mt-5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">
              {error}
            </p>
          )}

          <button type="submit" disabled={busy}
            className="mt-6 w-full rounded-xl bg-emerald-800 text-white font-semibold py-3.5 disabled:opacity-60 active:scale-[0.98] transition">
            {busy ? "Creating profile…" : "Check my eligibility"}
          </button>
          <p className="text-center text-xs text-zinc-500 mt-4">
            Already have an account?{" "}
            <Link href="/login" className="text-emerald-700 font-semibold">Log in</Link>
          </p>
        </form>
      </div>
    </main>
  );
}
