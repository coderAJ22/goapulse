import { z } from "zod";
import { checkPassword } from "@/lib/db/accounts";
import { getDatabase } from "@/lib/db/local";
import { signIn } from "@/lib/db/server";
import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { parseJsonBody } from "@/lib/utils/validation";

const credentials = z.object({ email: z.string().trim().min(3).max(254), password: z.string().min(1).max(200) }).strict();

export async function POST(request: Request) {
  const body = await parseJsonBody(request, credentials);
  if (!body.ok) return body.response;

  const user = await checkPassword(await getDatabase(), body.data.email, body.data.password);
  if (!user) return apiError("BAD_REQUEST", "The email or password is incorrect.");
  await signIn(user.id, request);
  return apiSuccess({ signedIn: true }, "Signed in");
}
