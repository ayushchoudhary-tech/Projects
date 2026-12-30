import type { UserProfile } from "@/modules/eligibility-engine/types";

export interface StoredUser {
  email: string;
  /** SHA-256 hex of password+salt. Client-side stub for Loop 1 — replaced by a real backend in a later loop. */
  passwordHash: string;
  salt: string;
  profile: UserProfile;
  createdAt: string;
}

export interface AuthResult {
  ok: boolean;
  error?: string;
  user?: StoredUser;
}
