import Anthropic from "@anthropic-ai/sdk";
import { createServerDb } from "@/lib/db/server";
import { answerQuestion, describeFailure } from "@/lib/intelligence/assistant/assistant";
import { EVERYONE, PER_VISITOR, RateLimiter } from "@/lib/intelligence/assistant/rate-limit";
import { chatRequestSchema } from "@/lib/intelligence/assistant/request";
import { validationError } from "@/lib/intelligence/http";
import { apiError } from "@/lib/utils/api-response";
import type { AssistantEvent } from "@/types/intelligence";

export const dynamic = "force-dynamic";

const TIMEOUT_MS = 45_000;
const limiter = new RateLimiter();

const visitorKey = (request: Request) =>
  `visitor:${request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local"}`;

/** Public, read-only assistant. Success is a stream with one AssistantEvent per line, as JSON. */
export async function POST(request: Request) {
  // Another site's form cannot send this content type, so it cannot spend our credit from a visitor's browser.
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return apiError("BAD_REQUEST", "Send the question as JSON.");
  }
  const body = chatRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return validationError(body.error, "This question can't be sent.");

  const wait = limiter.take([
    [visitorKey(request), PER_VISITOR],
    ["everyone", EVERYONE],
  ]);
  if (wait !== null) {
    const minutes = Math.ceil(wait / 60);
    return apiError(
      "RATE_LIMITED",
      `That's a lot of questions. Please try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`
    );
  }

  const { messages, zone } = body.data;
  // Opened before the response starts, while the request's cookies can still be read.
  const db = await createServerDb();
  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort());

  async function* events(): AsyncGenerator<AssistantEvent> {
    try {
      yield* answerQuestion({
        // Reads ANTHROPIC_API_KEY, or a sign-in made with `ant auth login`.
        client: new Anthropic({ timeout: TIMEOUT_MS, maxRetries: 1 }),
        context: { db, destination: process.env.NEXT_PUBLIC_DEFAULT_DESTINATION || "goa" },
        messages,
        selectedZone: zone,
        signal: abort.signal,
      });
    } catch (error) {
      if (abort.signal.aborted) return;
      console.error("[assistant] Answer failed", error);
      yield { type: "error", message: describeFailure(error) };
    }
  }

  const encoder = new TextEncoder();
  const source = events();
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await source.next();
      if (done) controller.close();
      else controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
    },
    cancel() {
      abort.abort();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
