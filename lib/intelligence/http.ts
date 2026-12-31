import type { NextResponse } from "next/server";
import { z } from "zod";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import { requireAuth } from "@/lib/supabase/auth";
import { createServerSupabaseClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { apiError } from "@/lib/utils/api-response";
import type { UserRole } from "@/types/database";
import { IntelligenceError } from "./repository";

/** Shared request handling for the Intelligence and Analytics routes. */
export const ANALYST_ROLES: readonly UserRole[] = ["authority", "admin"];
const STAFF_ROLES: readonly UserRole[] = ["authority", "field_worker", "admin"];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuidSchema = z.string().regex(UUID, "Must be a valid UUID");

/** Accepts a slug or an id. */
export const referenceSchema = z.string().trim().min(1).max(100);
export const destinationSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .default(process.env.NEXT_PUBLIC_DEFAULT_DESTINATION || "goa");

export function parseQuery<S extends z.ZodTypeAny>(request: Request, schema: S) {
  return schema.safeParse(Object.fromEntries(new URL(request.url).searchParams)) as z.SafeParseReturnType<
    z.input<S>,
    z.output<S>
  >;
}

export function validationError(error: z.ZodError, message = "Some request values are not valid.") {
  return apiError("VALIDATION_ERROR", message, {
    details: error.issues.map((issue) => `${issue.path.join(".") || "request"}: ${issue.message}`),
  });
}

/** Works for signed-out visitors. Role comes from the database, never the request. */
export async function getViewer() {
  const auth = await requireAuth();
  if (auth.ok) return { db: auth.supabase, staff: STAFF_ROLES.includes(auth.role) };
  return { db: await createServerSupabaseClient(), staff: false };
}

/** Returns 503 without Supabase, and turns thrown errors into the standard envelope. */
export async function handle(run: () => Promise<NextResponse>): Promise<NextResponse> {
  if (!isSupabaseServerConfigured() && !isLocalDemoMode()) {
    return apiError("SERVICE_UNAVAILABLE", "Supabase is not configured yet.");
  }
  try {
    return await run();
  } catch (error) {
    if (error instanceof IntelligenceError) return apiError(error.code, error.message);
    console.error("[intelligence] Unexpected error", error);
    return apiError("INTERNAL_ERROR", "Something went wrong while processing this request.");
  }
}
