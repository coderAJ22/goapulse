import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import {
  getLocalStore,
  isLocalDemoMode,
  LOCAL_DEMO_AUTHORITY_ID,
  LOCAL_DEMO_TOURIST_ID,
  LOCAL_DEMO_WORKER_ID,
} from "@/lib/demo/local-store";
import { recordAuditEvent } from "@/lib/administration/audit-log";
import type { Profile, UserRole } from "@/types/database";

const scrypt = promisify(scryptCallback);

// shortcut: in-memory local dev accounts/sessions reset on server restart; configure Supabase Auth via .env.local for persistence.
export const LOCAL_SESSION_COOKIE = "pp_local_session";
export const SESSION_MAX_AGE_SECONDS =
  Number.isFinite(Number(process.env.LOCAL_SESSION_MAX_AGE_SECONDS)) &&
  Number(process.env.LOCAL_SESSION_MAX_AGE_SECONDS) > 0
    ? Number(process.env.LOCAL_SESSION_MAX_AGE_SECONDS)
    : 60 * 60 * 2; // 2 hours default

interface LocalAccountRecord {
  userId: string;
  passwordSalt: string;
  passwordHash: string;
}

interface LocalSessionRecord {
  userId: string;
  expiresAt: number; // unix ms
}

interface LocalAuthState {
  accounts: Map<string, LocalAccountRecord>;
  sessions: Map<string, LocalSessionRecord>; // opaque token -> session
  attempts: Map<string, number[]>; // key -> timestamps (ms)
}

declare global {
  var __placepulseLocalAuthState: LocalAuthState | undefined;
}

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 15;

function getState(): LocalAuthState {
  if (!globalThis.__placepulseLocalAuthState) {
    globalThis.__placepulseLocalAuthState = {
      accounts: new Map(),
      sessions: new Map(),
      attempts: new Map(),
    };
  }
  return globalThis.__placepulseLocalAuthState;
}

/**
 * Simple sliding-window limiter for local auth endpoints.
 */
export function checkLocalAuthRateLimit(key: string): boolean {
  const state = getState();
  const now = Date.now();
  const recent = (state.attempts.get(key) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (recent.length >= RATE_LIMIT_MAX_ATTEMPTS) {
    state.attempts.set(key, recent);
    return false;
  }
  recent.push(now);
  state.attempts.set(key, recent);
  return true;
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return derived.toString("hex");
}

async function verifyPassword(
  password: string,
  salt: string,
  storedHex: string
): Promise<boolean> {
  const candidate = (await scrypt(password, salt, 64)) as Buffer;
  const stored = Buffer.from(storedHex, "hex");
  return candidate.length === stored.length && timingSafeEqual(candidate, stored);
}

/**
 * Lazily seeds optional local dev accounts strictly from env vars
 * with no hardcoded credentials in source code.
 */
async function ensureEnvAccounts(): Promise<void> {
  const configured: Array<{
    userId: string;
    email?: string;
    password?: string;
    fullName: string;
    role: UserRole;
  }> = [
    {
      userId: "00000000-0000-0000-0000-000000000004",
      email: process.env.LOCAL_ADMIN_EMAIL,
      password: process.env.LOCAL_ADMIN_PASSWORD,
      fullName: "Administrator",
      role: "admin",
    },
    {
      userId: LOCAL_DEMO_AUTHORITY_ID,
      email: process.env.LOCAL_AUTHORITY_EMAIL,
      password: process.env.LOCAL_AUTHORITY_PASSWORD,
      fullName: "Demo Authority",
      role: "authority",
    },
    {
      userId: LOCAL_DEMO_WORKER_ID,
      email: process.env.LOCAL_FIELD_EMAIL,
      password: process.env.LOCAL_FIELD_PASSWORD,
      fullName: "Demo Field Crew Lead",
      role: "field_worker",
    },
    {
      userId: LOCAL_DEMO_TOURIST_ID,
      email: process.env.LOCAL_TOURIST_EMAIL,
      password: process.env.LOCAL_TOURIST_PASSWORD,
      fullName: "Demo Traveller",
      role: "tourist",
    },
  ];

  const state = getState();
  const store = getLocalStore();
  const now = new Date().toISOString();

  for (const entry of configured) {
    const email = entry.email?.trim().toLowerCase();
    const password = entry.password;
    if (!email || !password || password.length < 6 || state.accounts.has(email)) {
      continue;
    }

    const salt = randomBytes(16).toString("hex");
    const passwordHash = await hashPassword(password, salt);

    const existing = store.profiles.find((p) => p.id === entry.userId);
    if (existing) {
      existing.email = email;
      existing.role = entry.role;
    } else {
      store.profiles.push({
        id: entry.userId,
        email,
        full_name: entry.fullName,
        role: entry.role,
        phone: null,
        avatar_url: null,
        assigned_destination_id: null,
        assigned_zone_id: null,
        created_at: now,
        updated_at: now,
      });
    }

    state.accounts.set(email, {
      userId: entry.userId,
      passwordSalt: salt,
      passwordHash,
    });
  }
}

export async function registerLocalAccount(input: {
  email: string;
  password: string;
  fullName?: string;
}): Promise<{ ok: true; profile: Profile } | { ok: false; message: string }> {
  await ensureEnvAccounts();
  const state = getState();
  const store = getLocalStore();
  const normalizedEmail = input.email.trim().toLowerCase();

  if (state.accounts.has(normalizedEmail)) {
    return { ok: false, message: "An account with this email already exists." };
  }

  const now = new Date().toISOString();
  const userId = crypto.randomUUID();
  const salt = randomBytes(16).toString("hex");
  const passwordHash = await hashPassword(input.password, salt);

  const profile: Profile = {
    id: userId,
    email: normalizedEmail,
    full_name: input.fullName?.trim() || normalizedEmail.split("@")[0] || "Traveller",
    role: "tourist",
    phone: null,
    avatar_url: null,
    assigned_destination_id: null,
    assigned_zone_id: null,
    created_at: now,
    updated_at: now,
  };

  store.profiles.push(profile);
  state.accounts.set(normalizedEmail, {
    userId,
    passwordSalt: salt,
    passwordHash,
  });

  recordAuditEvent({
    actor: normalizedEmail,
    action: "auth.signup",
    target: userId,
    details: "Created local tourist account",
  });

  return { ok: true, profile };
}

export async function signInLocalAccount(input: {
  email: string;
  password: string;
}): Promise<{ ok: true; profile: Profile; token: string } | { ok: false; message: string }> {
  await ensureEnvAccounts();
  const state = getState();
  const store = getLocalStore();
  const normalizedEmail = input.email.trim().toLowerCase();
  const record = state.accounts.get(normalizedEmail);

  if (!record || !(await verifyPassword(input.password, record.passwordSalt, record.passwordHash))) {
    return { ok: false, message: "Invalid email or password." };
  }

  const profile = store.profiles.find((p) => p.id === record.userId);
  if (!profile) {
    return { ok: false, message: "Account profile not found." };
  }

  const now = Date.now();
  for (const [existingToken, session] of state.sessions) {
    if (session.expiresAt <= now) state.sessions.delete(existingToken);
  }

  const token = randomBytes(32).toString("hex");
  state.sessions.set(token, {
    userId: profile.id,
    expiresAt: now + SESSION_MAX_AGE_SECONDS * 1000,
  });

  recordAuditEvent({
    actor: profile.email,
    action: "auth.signin",
    target: profile.id,
    details: `Signed in as ${profile.role}`,
  });

  return { ok: true, profile, token };
}

export async function createLocalOAuthSession(input: {
  email: string;
  fullName?: string;
  avatarUrl?: string;
}): Promise<{ ok: true; profile: Profile; token: string } | { ok: false; message: string }> {
  await ensureEnvAccounts();
  const state = getState();
  const store = getLocalStore();
  const normalizedEmail = input.email.trim().toLowerCase();

  let profile = store.profiles.find((p) => p.email.toLowerCase() === normalizedEmail);
  const ts = new Date().toISOString();

  if (profile && profile.role !== "tourist") {
    recordAuditEvent({
      actor: normalizedEmail,
      action: "auth.google_blocked",
      target: profile.id,
      details: `Blocked Google sign-in for ${profile.role} account`,
    });
    return {
      ok: false,
      message: "Google sign-in is available for tourist accounts only.",
    };
  }

  if (!profile) {
    profile = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      full_name: input.fullName?.trim() || normalizedEmail.split("@")[0] || "Traveller",
      role: "tourist",
      phone: null,
      avatar_url: input.avatarUrl ?? null,
      assigned_destination_id: null,
      assigned_zone_id: null,
      created_at: ts,
      updated_at: ts,
    };
    store.profiles.push(profile);
  } else {
    if (input.fullName?.trim() && !profile.full_name) {
      profile.full_name = input.fullName.trim();
    }
    if (input.avatarUrl && /^https?:\/\//i.test(input.avatarUrl)) {
      profile.avatar_url = input.avatarUrl;
    }
    profile.updated_at = ts;
  }

  const now = Date.now();
  for (const [existingToken, session] of state.sessions) {
    if (session.expiresAt <= now) state.sessions.delete(existingToken);
  }

  const token = randomBytes(32).toString("hex");
  state.sessions.set(token, {
    userId: profile.id,
    expiresAt: now + SESSION_MAX_AGE_SECONDS * 1000,
  });

  recordAuditEvent({
    actor: profile.email,
    action: "auth.google_signin",
    target: profile.id,
    details: "Signed in via Google OAuth (tourist)",
  });

  return { ok: true, profile, token };
}

export async function getLocalSessionProfile(request?: Request): Promise<Profile | null> {
  if (!isLocalDemoMode(request)) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  if (!token) return null;

  const state = getState();
  const session = state.sessions.get(token);
  if (!session) return null;

  if (Date.now() > session.expiresAt) {
    state.sessions.delete(token);
    return null;
  }

  return getLocalStore().profiles.find((p) => p.id === session.userId) ?? null;
}

export async function clearLocalSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  if (token) {
    getState().sessions.delete(token);
  }
}

