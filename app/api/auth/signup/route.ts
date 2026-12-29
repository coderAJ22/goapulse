import { z } from "zod";
import { createUser } from "@/lib/db/accounts";
import { getDatabase } from "@/lib/db/local";
import { signIn } from "@/lib/db/server";
import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { parseJsonBody } from "@/lib/utils/validation";

const account = z
  .object({
    email: z.string().trim().email().max(254),
    password: z.string().min(6).max(200),
    full_name: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

/** New accounts are always tourists. Staff roles cannot be requested here. */
export async function POST(request: Request) {
  const body = await parseJsonBody(request, account);
  if (!body.ok) return body.response;

  try {
    const { email, password, full_name } = body.data;
    const user = await createUser(await getDatabase(), { email, password, fullName: full_name });
    await signIn(user.id, request);
    return apiSuccess({ signedIn: true }, "Account created", { status: 201 });
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      return apiError("CONFLICT", "An account with this email already exists.");
    }
    console.error("[auth] Sign-up failed", error);
    return apiError("INTERNAL_ERROR", "Unable to create the account right now.");
  }
}
