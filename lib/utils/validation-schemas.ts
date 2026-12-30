import { z } from "zod";

export const uuidSchema = z.string().uuid("Must be a valid UUID.");

export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(
    /^[a-z0-9-]+$/,
    "Slug may only contain lowercase letters, numbers, and hyphens."
  );

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const profileUpdateSchema = z
  .object({
    full_name: z.string().trim().min(1).max(120).optional(),
    phone: z.string().trim().min(5).max(30).nullable().optional(),
    avatar_url: z
      .string()
      .trim()
      .url()
      .max(500)
      .refine((value) => /^https?:\/\//i.test(value), "Avatar URL must use http or https.")
      .nullable()
      .optional(),
  })
  .strict();

export function formatZodIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
    return `${path}${issue.message}`;
  });
}

/**
 * Ensures post-login redirect paths stay strictly relative to this app.
 */
export function safeRedirectPath(
  candidate: string | null | undefined,
  fallback = "/explore"
): string {
  if (!candidate || typeof candidate !== "string") {
    return fallback;
  }

  if (
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.startsWith("/\\")
  ) {
    return fallback;
  }

  return candidate;
}

