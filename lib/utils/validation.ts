import { z } from "zod";
import { apiError } from "@/lib/utils/api-response";
import {
  formatZodIssues,
  paginationQuerySchema,
  profileUpdateSchema,
  safeRedirectPath,
  slugSchema,
  uuidSchema,
} from "@/lib/utils/validation-schemas";
import type { ApiErrorCode } from "@/types/api";

export {
  formatZodIssues,
  paginationQuerySchema,
  profileUpdateSchema,
  safeRedirectPath,
  slugSchema,
  uuidSchema,
};

export async function parseJsonBody<TSchema extends z.ZodTypeAny>(
  request: Request,
  schema: TSchema
): Promise<
  | { ok: true; data: z.infer<TSchema> }
  | { ok: false; response: ReturnType<typeof apiError> }
> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return {
      ok: false,
      response: apiError("BAD_REQUEST", "Request body must be valid JSON."),
    };
  }

  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false,
      response: apiError("VALIDATION_ERROR", "Request validation failed.", {
        details: formatZodIssues(parsed.error),
      }),
    };
  }

  return { ok: true, data: parsed.data };
}

export function parseSearchParams<TSchema extends z.ZodTypeAny>(
  searchParams: URLSearchParams,
  schema: TSchema
):
  | { ok: true; data: z.infer<TSchema> }
  | { ok: false; response: ReturnType<typeof apiError> } {
  const input: Record<string, string> = {};
  searchParams.forEach((value, key) => {
    input[key] = value;
  });

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      response: apiError("VALIDATION_ERROR", "Invalid query parameters.", {
        details: formatZodIssues(parsed.error),
      }),
    };
  }

  return { ok: true, data: parsed.data };
}

/**
 * Maps common PostgreSQL / PostgREST error codes to standard API error responses
 * without leaking raw SQL internals.
 */
export function mapDatabaseError(
  error: { code?: string; message?: string } | null | undefined,
  fallbackMessage = "A database error occurred."
) {
  const code = error?.code ?? "";
  let apiCode: ApiErrorCode = "INTERNAL_ERROR";
  let message = fallbackMessage;

  switch (code) {
    case "23505":
      apiCode = "CONFLICT";
      message = "A record with this unique value already exists.";
      break;
    case "23503":
      apiCode = "BAD_REQUEST";
      message = "Referenced record does not exist.";
      break;
    case "22P02":
      apiCode = "BAD_REQUEST";
      message = "Invalid identifier or input format.";
      break;
    case "42501":
      apiCode = "FORBIDDEN";
      message = "You do not have permission to perform this action.";
      break;
    case "PGRST116":
      apiCode = "NOT_FOUND";
      message = "Requested record was not found.";
      break;
    default:
      break;
  }

  return apiError(apiCode, message);
}
