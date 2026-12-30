// ---------------------------------------------------------------------------
// Loop-1 auth: browser-local account store (localStorage + WebCrypto hash).
// This is a deliberate stub so the profile → eligibility flow works end to
// end offline; a later loop replaces this module with a real backend. The
// public API (signup/login/logout/getCurrentUser/updateProfile) is the
// contract that must survive that swap.
// ---------------------------------------------------------------------------

import type { UserProfile } from "@/modules/eligibility-engine/types";
import type { AuthResult, StoredUser } from "./types";

const USERS_KEY = "ob_users_v1";
const SESSION_KEY = "ob_session_v1";

function loadUsers(): Record<string, StoredUser> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(USERS_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function saveUsers(users: Record<string, StoredUser>): void {
  window.localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function signup(
  email: string,
  password: string,
  profile: UserProfile,
): Promise<AuthResult> {
  const key = email.trim().toLowerCase();
  if (!key || !password) return { ok: false, error: "Email and password are required." };
  if (password.length < 6) return { ok: false, error: "Password must be at least 6 characters." };

  const users = loadUsers();
  if (users[key]) return { ok: false, error: "An account with this email already exists. Please log in." };

  const salt = crypto.randomUUID();
  const user: StoredUser = {
    email: key,
    salt,
    passwordHash: await hashPassword(password, salt),
    profile,
    createdAt: new Date().toISOString(),
  };
  users[key] = user;
  saveUsers(users);
  window.localStorage.setItem(SESSION_KEY, key);
  return { ok: true, user };
}

export async function login(email: string, password: string): Promise<AuthResult> {
  const key = email.trim().toLowerCase();
  const users = loadUsers();
  const user = users[key];
  if (!user) return { ok: false, error: "No account found for this email." };
  const hash = await hashPassword(password, user.salt);
  if (hash !== user.passwordHash) return { ok: false, error: "Incorrect password." };
  window.localStorage.setItem(SESSION_KEY, key);
  return { ok: true, user };
}

export function logout(): void {
  window.localStorage.removeItem(SESSION_KEY);
}

export function getCurrentUser(): StoredUser | null {
  if (typeof window === "undefined") return null;
  const key = window.localStorage.getItem(SESSION_KEY);
  if (!key) return null;
  return loadUsers()[key] ?? null;
}

export function updateProfile(profile: UserProfile): AuthResult {
  const current = getCurrentUser();
  if (!current) return { ok: false, error: "Not logged in." };
  const users = loadUsers();
  users[current.email] = { ...current, profile };
  saveUsers(users);
  return { ok: true, user: users[current.email] };
}
