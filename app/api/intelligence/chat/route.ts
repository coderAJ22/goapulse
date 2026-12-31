import { answerQuestion } from "@/lib/intelligence/assistant/assistant";
import {
  CONFIDENTIAL_REFUSAL,
  isConfidentialQuery,
  redactConfidentialOutput,
} from "@/lib/intelligence/assistant/confidentiality";
import { answerWithGroundedGemini } from "@/lib/intelligence/assistant/gemini-grounded";
import { EVERYONE, PER_VISITOR, RateLimiter } from "@/lib/intelligence/assistant/rate-limit";
import { chatRequestSchema } from "@/lib/intelligence/assistant/request";
import { validationError } from "@/lib/intelligence/http";
import type { DbClient } from "@/lib/intelligence/repository";
import { getLocalSnapshotsWithLive, getLocalStore, isLocalDemoMode } from "@/lib/demo/local-store";
import { createServerSupabaseClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { apiError } from "@/lib/utils/api-response";
import type { AssistantEvent } from "@/types/intelligence";

export const dynamic = "force-dynamic";

const limiter = new RateLimiter();

const visitorKey = (request: Request) =>
  `visitor:${request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local"}`;

type Row = Record<string, unknown>;

function createLocalReadDb(): DbClient {
  const store = getLocalStore();
  const tables: Record<string, () => Row[]> = {
    destinations: () => store.destinations as unknown as Row[],
    zones: () => store.zones as unknown as Row[],
    places: () => store.places as unknown as Row[],
    facilities: () => store.facilities as unknown as Row[],
    pressure_snapshots: () => getLocalSnapshotsWithLive() as unknown as Row[],
    recommendations: () => store.recommendations as unknown as Row[],
    incidents: () => store.incidents as unknown as Row[],
    tasks: () => store.tasks as unknown as Row[],
  };

  const makeBuilder = (table: string) => {
    let filters: Array<(row: Row) => boolean> = [];
    let orderKey: string | null = null;
    let ascending = true;
    let maxRows: number | null = null;
    let rangeBounds: [number, number] | null = null;

    const run = () => {
      let rows = (tables[table]?.() ?? []).filter((row) => filters.every((fn) => fn(row)));
      if (orderKey) {
        const key = orderKey;
        rows = [...rows].sort((a, b) => {
          const av = String(a[key] ?? "");
          const bv = String(b[key] ?? "");
          return ascending ? av.localeCompare(bv) : bv.localeCompare(av);
        });
      }
      if (rangeBounds) rows = rows.slice(rangeBounds[0], rangeBounds[1] + 1);
      if (maxRows !== null) rows = rows.slice(0, maxRows);
      return rows;
    };

    const builder = {
      select: () => builder,
      eq: (col: string, val: unknown) => {
        filters = [...filters, (r) => r[col] === val];
        return builder;
      },
      is: (col: string, val: unknown) => {
        filters = [...filters, (r) => (r[col] ?? null) === val];
        return builder;
      },
      in: (col: string, vals: unknown[]) => {
        const set = new Set(vals);
        filters = [...filters, (r) => set.has(r[col])];
        return builder;
      },
      gte: (col: string, val: string) => {
        filters = [...filters, (r) => String(r[col] ?? "") >= val];
        return builder;
      },
      lte: (col: string, val: string) => {
        filters = [...filters, (r) => String(r[col] ?? "") <= val];
        return builder;
      },
      order: (col: string, opts?: { ascending?: boolean }) => {
        orderKey = col;
        ascending = opts?.ascending !== false;
        return builder;
      },
      limit: (n: number) => {
        maxRows = n;
        return builder;
      },
      range: (from: number, to: number) => {
        rangeBounds = [from, to];
        return builder;
      },
      maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
      then: <TResult1 = { data: Row[]; error: null }>(
        onfulfilled?: ((value: { data: Row[]; error: null }) => TResult1 | PromiseLike<TResult1>) | null
      ) => Promise.resolve({ data: run(), error: null }).then(onfulfilled ?? undefined),
    };

    return builder;
  };

  return { from: (table: string) => makeBuilder(table) } as unknown as DbClient;
}

/** Public, read-only assistant. Success is a stream with one AssistantEvent per line, as JSON. */
export async function POST(request: Request) {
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

  let db: DbClient;
  if (isSupabaseServerConfigured()) {
    db = await createServerSupabaseClient();
  } else if (isLocalDemoMode(request)) {
    db = createLocalReadDb();
  } else {
    return apiError("SERVICE_UNAVAILABLE", "Assistant data source is not configured.");
  }

  const { messages, zone } = body.data;
  const lastQuestion = messages.at(-1)?.content ?? "";
  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort());

  const geminiKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.AI_PROVIDER_API_KEY?.trim();

  async function* events(): AsyncGenerator<AssistantEvent> {
    if (isConfidentialQuery(lastQuestion)) {
      yield { type: "text", text: CONFIDENTIAL_REFUSAL };
      yield { type: "done", places: [], pages: [], basis: "built_in" };
      return;
    }

    try {
      const source = geminiKey
        ? answerWithGroundedGemini({
            apiKey: geminiKey,
            db,
            destination: process.env.NEXT_PUBLIC_DEFAULT_DESTINATION || "goa",
            messages,
            signal: abort.signal,
          })
        : answerQuestion({
            connection: { apiKey: process.env.GROQ_API_KEY, signal: abort.signal },
            context: { db, destination: process.env.NEXT_PUBLIC_DEFAULT_DESTINATION || "goa" },
            messages,
            selectedZone: zone,
          });

      for await (const event of source) {
        if (event.type === "text") {
          yield { ...event, text: redactConfidentialOutput(event.text) };
        } else {
          yield event;
        }
      }
    } catch (error) {
      if (abort.signal.aborted) return;
      console.error("[assistant] Answer failed", error);
      // Fall back to safe built-in answers if the external AI provider rejects the request.
      yield* answerQuestion({
        connection: { apiKey: undefined, signal: abort.signal },
        context: { db, destination: process.env.NEXT_PUBLIC_DEFAULT_DESTINATION || "goa" },
        messages,
        selectedZone: zone,
      });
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
