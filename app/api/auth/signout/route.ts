import { signOut } from "@/lib/db/server";
import { apiSuccess } from "@/lib/utils/api-response";

export async function POST() {
  await signOut();
  return apiSuccess({ signedOut: true }, "Signed out");
}
