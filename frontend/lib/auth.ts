/**
 * lib/auth.ts
 * ───────────
 * Auth service — register and login now talk to the FastAPI backend
 * (http://localhost:8000) which saves everything to PostgreSQL.
 *
 * All other helpers (profile update, admin functions, etc.) keep working
 * via localStorage so the rest of the app is unaffected.
 */

import type { Subscription, User } from "./types";
import { apiRegister, apiLogin, apiUpdateProfile, type BackendUser } from "./api";

const USERS_KEY = "er_ai_users_v2";

// ID used only to remove legacy demo-admin data from older browser storage.
const LEGACY_ADMIN_ID = "superadmin-fixed-id";

// ── Internal localStorage helpers (kept for admin / profile features) ─────────
function getUsers(): User[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(USERS_KEY) || "[]"); }
  catch { return []; }
}

function saveUsers(users: User[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function genId(): string {
  return crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/** Convert a backend user object to the frontend User shape */
function backendToFrontendUser(bu: {
  id: number;
  full_name: string;
  email: string;
  role: string;
  plan: string;
  is_active?: boolean;
  email_verified?: boolean;
  avatar?: string | null;
  created_at?: string;
  last_login?: string | null;
  conversions_used_this_month: number;
  subscription?: any;  // Backend now returns subscription object
}): User {
  return {
    id: String(bu.id),
    name: bu.full_name,
    email: bu.email,
    role: bu.role as "user" | "admin",
    plan: (bu.plan || "free") as "free" | "pro" | "ultimate",  // CRITICAL FIX: Use actual plan from DB
    // Use real DB timestamps so "Member since" and "Last login" are correct
    createdAt: bu.created_at ? new Date(bu.created_at).getTime() : Date.now(),
    lastLogin: bu.last_login ? new Date(bu.last_login).getTime() : undefined,
    emailVerified: bu.email_verified ?? true,
    suspended: false,
    // Restore saved avatar so profile photo survives re-login
    avatar: bu.avatar ?? undefined,
    // CRITICAL FIX: Use subscription from backend if available, otherwise build from plan
    subscription: bu.subscription || {
      planId: (bu.plan || "free") as "free" | "pro" | "ultimate",
      startedAt: Date.now(),
      renewsAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
      conversionsUsedThisMonth: bu.conversions_used_this_month,
      aiGenerationsUsedThisMonth: 0,
      lastResetMonth: new Date().toISOString().slice(0, 7),
    },
  };
}

// ── Remove the old client-side demo admin from browser storage ────────────────
export function removeLegacyAdmin() {
  if (typeof window === "undefined") return;
  const users = getUsers();
  const cleaned = users.filter((u) => u.id !== LEGACY_ADMIN_ID);
  localStorage.removeItem(`er_ai_pw_${LEGACY_ADMIN_ID}`);
  if (cleaned.length !== users.length) {
    saveUsers(cleaned);
  }
}

// ── Register — saves to PostgreSQL ────────────────────────────────────────────
export async function registerUser(
  name: string,
  email: string,
  password: string
): Promise<{ user: User; token: string }> {
  const trimEmail = email.trim().toLowerCase();

  // Call FastAPI backend → INSERT INTO users
  const result = await apiRegister({
    full_name: name.trim(),
    email: trimEmail,
    password,
  });

  const user  = backendToFrontendUser(result.user);
  const token = buildToken(user);
  return { user, token };
}

// ── Login — validates against PostgreSQL, updates last_login ──────────────────
export async function loginUser(
  email: string,
  password: string
): Promise<{ user: User; token: string; projects?: any[]; quickHistory?: any[] }> {
  const trimEmail = email.trim().toLowerCase();

  // All users authenticate through the backend.
  const result = await apiLogin({ email: trimEmail, password }) as any;
  const user   = backendToFrontendUser(result.user);
  user.lastLogin = Date.now();
  const token  = buildToken(user);
  return {
    user,
    token,
    projects: result.projects,
    quickHistory: result.quick_history,
  };
}

// ── Google login — calls real backend ────────────────────────────────────────
export async function googleLogin(credential: string): Promise<{ user: User; token: string; projects?: any[]; quickHistory?: any[]; needs_password_setup?: boolean }> {
  const { apiGoogleLogin } = await import("./api");
  const result = await apiGoogleLogin(credential);
  const user   = backendToFrontendUser(result.user);
  user.lastLogin = Date.now();
  const token  = buildToken(user);
  return {
    user,
    token,
    projects: result.projects,
    quickHistory: result.quick_history,
    needs_password_setup: result.needs_password_setup,  // Pass through from backend
  };
}

// ── Forgot password (mock — unchanged) ───────────────────────────────────────
export async function forgotPassword(email: string): Promise<void> {
  await delay(600);
  // In production: call backend to send reset email
}

// ── Send OTP for password reset ───────────────────────────────────────────────
export async function sendPasswordResetOTP(email: string): Promise<void> {
  const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  const res = await fetch(`${API}/forgot-password/send-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || "Failed to send OTP");
  }
}

// ── Verify OTP ────────────────────────────────────────────────────────────────
export async function verifyPasswordResetOTP(email: string, otp: string): Promise<void> {
  const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  const res = await fetch(`${API}/forgot-password/verify-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, otp }),
  });
  
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || "Failed to verify OTP");
  }
}

// ── Reset password with OTP ───────────────────────────────────────────────────
export async function resetPasswordWithOTP(email: string, newPassword: string): Promise<void> {
  const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  const res = await fetch(`${API}/forgot-password/reset`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, new_password: newPassword }),
  });
  
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || "Failed to reset password");
  }
}

// ── Update profile — calls backend, works for DB users ───────────────────────
export async function updateProfile(
  userId: string,
  updates: Partial<Pick<User, "name" | "avatar">>
): Promise<User> {
  const numericId = parseInt(userId, 10);
  if (!isNaN(numericId)) {
    const payload: { full_name?: string; avatar?: string } = {};
    if (updates.name)   payload.full_name = updates.name;
    if (updates.avatar !== undefined) payload.avatar = updates.avatar;
    const result = await apiUpdateProfile(numericId, payload);
    // Build full user and preserve the avatar in the returned object
    const user = backendToFrontendUser(result.user);
    // avatar comes back from backend as result.user.avatar
    user.avatar = result.user.avatar ?? updates.avatar ?? undefined;
    return user;
  }

  // Fallback: localStorage (super admin)
  await delay(300);
  const users = getUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) throw new Error("User not found.");
  if (updates.name) updates.name = sanitize(updates.name).slice(0, 80);
  users[idx] = { ...users[idx], ...updates };
  saveUsers(users);
  return users[idx];
}

// ── Change password ────────────────────────────────────────────────────────────
export async function changePassword(
  userId: string,
  currentPw: string,
  newPw: string
): Promise<void> {
  if (newPw.length < 8) throw new Error("New password must be at least 8 characters.");

  // Real DB user — verify + update via backend
  const numericId = parseInt(userId, 10);
  if (!isNaN(numericId)) {
    const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    const res = await fetch(`${API}/user/${numericId}/password`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current_password: currentPw, new_password: newPw }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || "Failed to change password.");
    }
    return;
  }

  throw new Error("Password changes require a registered backend account.");
}

// ── Delete account (hard delete from DB for real users, localStorage for SA) ──
export async function deleteAccount(userId: string): Promise<void> {
  await delay(500);
  // For real DB users (numeric ID) — permanently delete row from PostgreSQL
  const numericId = parseInt(userId, 10);
  if (!isNaN(numericId)) {
    const { apiDeleteAccount } = await import("./api");
    await apiDeleteAccount(numericId);
    return;
  }

  throw new Error("Account deletion requires a registered backend account.");
}

// ── Admin helpers (localStorage — unchanged) ──────────────────────────────────
export function getAllUsers(): User[] {
  return getUsers().filter((u) => u.id !== LEGACY_ADMIN_ID);
}

export function toggleSuspend(userId: string): void {
  if (userId === LEGACY_ADMIN_ID) return;
  const users = getUsers();
  saveUsers(users.map((u) => (u.id === userId ? { ...u, suspended: !u.suspended } : u)));
}

export function adminDeleteUser(userId: string): void {
  if (userId === LEGACY_ADMIN_ID) return;
  saveUsers(getUsers().filter((u) => u.id !== userId));
  localStorage.removeItem(`er_ai_pw_${userId}`);
}

export function adminUpdateUser(
  userId: string,
  updates: Partial<Pick<User, "name" | "avatar" | "suspended" | "subscription">>
): User | null {
  if (userId === LEGACY_ADMIN_ID) return null;
  const users = getUsers();
  const index = users.findIndex((u) => u.id === userId);
  if (index === -1) return null;
  users[index] = { ...users[index], ...updates };
  saveUsers(users);
  return users[index];
}

export function adminUpdateSubscription(
  userId: string,
  subscription: Subscription
): User | null {
  return adminUpdateUser(userId, { subscription });
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function buildToken(user: User): string {
  return btoa(JSON.stringify({ id: user.id, role: user.role, ts: Date.now() }));
}

function sanitize(str: string): string {
  return str.replace(/[<>"'`\\]/g, "").trim();
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
