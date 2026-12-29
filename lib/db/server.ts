import { cookies } from "next/headers";
import { endSession, findSession, SESSION_DAYS, startSession } from "./accounts";
import { adminClientFor, clientFor, getDatabase, type UserDb } from "./local";
import type { DbClient } from "./query";
import { SESSION_COOKIE } from "./session-cookie";

/** Database access as the signed-in visitor, or as an anonymous one. */
export async function createServerDb(): Promise<UserDb> {
  // Read first: this marks the page as dynamic, so a build never opens the database.
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const database = await getDatabase();
  return clientFor(database, token ? await findSession(database, token) : null);
}

/** Skips the access policies. Check the caller's role before using this. */
export async function createAdminDb(): Promise<DbClient> {
  return adminClientFor(await getDatabase());
}

export async function signIn(userId: string, request: Request): Promise<void> {
  const token = await startSession(await getDatabase(), userId);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // The demo is served over plain http on localhost or the local network.
    secure: new URL(request.url).protocol === "https:",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function signOut(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await endSession(await getDatabase(), token);
  store.delete(SESSION_COOKIE);
}
