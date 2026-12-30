import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { getLocalStore, isLocalDemoMode } from "@/lib/demo/local-store";
import type { Profile } from "@/types/database";

const scrypt = promisify(scryptCallback);

// shortcut: in-memory local dev accounts/sessions reset on server restart; configure Supabase Auth via .env.local for persistence.
export const LOCAL_SESSION_COOKIE = "pp_local_session";

interface LocalAccountRecord {
  userId: string;
  passwordSalt: string;
  passwordHash: string;
}

interface LocalAuthState {
  accounts: Map<string, LocalAccountRecord>;
  sessions: Map<string, string>; // opaque token -> userId
}

declare global {
  var __placepulseLocalAuthState: LocalAuthState | undefined;
}

function getState(): LocalAuthState {
  if (!globalThis.__placepulseLocalAuthState) {
    globalThis.__placepulseLocalAuthState = {
      accounts: new Map(),
      sessions: new Map(),
    };
  }
  return globalThis.__placepulseLocalAuthState;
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

export async function registerLocalAccount(input: {
  email: string;
  password: string;
  fullName?: string;
}): Promise<{ ok: true; profile: Profile } | { ok: false; message: string }> {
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

  return { ok: true, profile };
}

export async function signInLocalAccount(input: {
  email: string;
  password: string;
}): Promise<{ ok: true; profile: Profile; token: string } | { ok: false; message: string }> {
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

  const token = randomBytes(32).toString("hex");
  state.sessions.set(token, profile.id);

  return { ok: true, profile, token };
}

export async function getLocalSessionProfile(request?: Request): Promise<Profile | null> {
  if (!isLocalDemoMode(request)) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  if (!token) return null;

  const userId = getState().sessions.get(token);
  if (!userId) return null;

  return getLocalStore().profiles.find((p) => p.id === userId) ?? null;
}

export async function clearLocalSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  if (token) {
    getState().sessions.delete(token);
  }
}

