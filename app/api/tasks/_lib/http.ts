import { z } from "zod";
import type { NextResponse } from "next/server";
import { requireAuth, requireRole, type AuthGuardSuccess } from "@/lib/supabase/auth";
import { apiError, apiSuccess } from "@/lib/utils/api-response";
import type { ApiErrorCode } from "@/types/api";
import type { UserRole, Task } from "@/types/database";

export const managers = ["authority", "admin"] as const;
export const staff = [...managers, "field_worker"] as const;
export const uuid = z.string().uuid();
export type Context = { params: Promise<{ id: string }> };
export type Session = AuthGuardSuccess;
export type DB = Session["supabase"];

export class OperationError extends Error {
  code: ApiErrorCode;
  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export async function handle(
  roles: readonly UserRole[] | null,
  action: (auth: Session) => Promise<NextResponse>,
) {
  try {
    const auth = roles ? await requireRole(roles) : await requireAuth();
    if (!auth.ok) return auth.response;
    return await action(auth);
  } catch (error) {
    if (error instanceof z.ZodError)
      return apiError("VALIDATION_ERROR", "Check the supplied values.", {
        details: error.issues.map((i) => i.path.join(".") + " " + i.message),
      });
    if (error instanceof OperationError) return apiError(error.code, error.message);
    return apiError("INTERNAL_ERROR", "The operation could not be completed. Refresh and retry.");
  }
}

export async function body(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new OperationError("BAD_REQUEST", "Expected JSON.");
  try {
    return await request.json();
  } catch {
    throw new OperationError("BAD_REQUEST", "Invalid JSON.");
  }
}

export function read<T>(result: { data: T; error: unknown }): NonNullable<T> {
  if (result.error) throw new OperationError("INTERNAL_ERROR", "Could not read or save this record.");
  if (result.data == null) throw new OperationError("NOT_FOUND", "Record not found.");
  return result.data;
}

export async function getTask({ supabase, user, role }: Session, id: string) {
  let query = supabase.from("tasks").select("*").eq("id", id);
  if (role === "field_worker") query = query.eq("assigned_to", user.id);
  return read(await query.maybeSingle<Task>());
}

const reference = z.string().trim().min(1).max(120).optional();
export const listFilters = z.object({
  destination: reference,
  zone: reference,
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  pageSize: z.coerce.number().int().min(1).max(1000).default(250),
});

export async function list(
  auth: Session,
  table: "incidents" | "tasks",
  filters: z.infer<typeof listFilters> & Record<string, string | number | undefined>,
) {
  const { destination, zone, page, pageSize, ...rest } = filters;
  let query = auth.supabase.from(table).select("*", { count: "exact" });
  if (table === "tasks" && auth.role === "field_worker") query = query.eq("assigned_to", auth.user.id);
  for (const [column, value] of Object.entries(rest)) {
    if (value !== undefined) query = query.eq(column, value);
  }
  for (const [name, value] of [
    ["destination", destination],
    ["zone", zone],
  ] as const) {
    if (!value) continue;
    if (uuid.safeParse(value).success) query = query.eq(name + "_id", value);
    else {
      const refs = read(
        await auth.supabase
          .from(name + "s")
          .select("id")
          .eq("slug", value),
      );
      if (!refs.length)
        return apiSuccess([], "No matching location", { meta: { total: 0, page, pageSize } });
      query = query.in(
        name + "_id",
        refs.map((row) => row.id),
      );
    }
  }
  const start = (page - 1) * pageSize;
  const result = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range(start, start + pageSize - 1);
  return apiSuccess(read(result), "Records loaded", {
    meta: { total: result.count ?? 0, page, pageSize },
  });
}

export async function validateWorker(db: DB, assigned_to: string, destination_id: string) {
  const worker = read(
    await db
      .from("profiles")
      .select("assigned_destination_id")
      .eq("id", assigned_to)
      .eq("role", "field_worker")
      .maybeSingle(),
  );
  if (worker.assigned_destination_id && worker.assigned_destination_id !== destination_id)
    throw new OperationError("VALIDATION_ERROR", "Choose a worker for this destination.");
}
