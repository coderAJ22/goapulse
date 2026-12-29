import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Sql } from "./engine.ts";

/** Email and password accounts with server-side sessions. Only a hash of each secret is stored. */
export interface User {
  id: string;
  email: string;
}

const derive = promisify(scrypt) as (password: string, salt: string, length: number) => Promise<Buffer>;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const SESSION_DAYS = 7;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await derive(password, salt, 64)).toString("hex")}`;
}

async function matchesPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  const expected = Buffer.from(hash, "hex");
  return timingSafeEqual(await derive(password, salt, expected.length), expected);
}

/** New accounts always start as tourists; a trigger creates the matching profile. */
export async function createUser(
  sql: Sql,
  input: { id?: string; email: string; password: string; fullName?: string }
): Promise<User> {
  const { rows } = await sql.query<User>(
    `insert into auth.users (id, email, password_hash, raw_user_meta_data)
     values (coalesce($1::uuid, gen_random_uuid()), $2, $3, $4::jsonb) returning id, email`,
    [
      input.id ?? null,
      normalizeEmail(input.email),
      await hashPassword(input.password),
      JSON.stringify(input.fullName ? { full_name: input.fullName } : {}),
    ]
  );
  return rows[0];
}

// Checked when the email is unknown, so both failures take about the same time.
let unknownUserHash: Promise<string> | undefined;

export async function checkPassword(sql: Sql, email: string, password: string): Promise<User | null> {
  const { rows } = await sql.query<User & { password_hash: string }>(
    "select id, email, password_hash from auth.users where email = $1",
    [normalizeEmail(email)]
  );
  const found = rows[0];
  const valid = await matchesPassword(password, found?.password_hash ?? (await (unknownUserHash ??= hashPassword("unknown"))));
  return found && valid ? { id: found.id, email: found.email } : null;
}

export async function startSession(sql: Sql, userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await sql.query("delete from auth.sessions where expires_at < now()");
  await sql.query(
    "insert into auth.sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3))",
    [hashToken(token), userId, SESSION_DAYS]
  );
  return token;
}

export async function findSession(sql: Sql, token: string): Promise<User | null> {
  const { rows } = await sql.query<User>(
    `select u.id, u.email from auth.sessions s join auth.users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now()`,
    [hashToken(token)]
  );
  return rows[0] ?? null;
}

export async function endSession(sql: Sql, token: string): Promise<void> {
  await sql.query("delete from auth.sessions where token_hash = $1", [hashToken(token)]);
}
