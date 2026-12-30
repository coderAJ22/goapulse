/** Minimal client for Groq's chat completions API. https://console.groq.com/docs */
const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const TIMEOUT_MS = 25_000;

export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

export type GroqMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; name: string; content: string };

export interface GroqRequest {
  model: string;
  messages: GroqMessage[];
  tools?: unknown[];
  tool_choice?: "auto" | "none" | "required";
}

export interface GroqConnection {
  apiKey: string | undefined;
  signal?: AbortSignal;
  fetch?: typeof fetch;
}

/** The AI could not be used: no key, no quota, no internet or a bad reply. */
export class AiUnavailableError extends Error {}

export interface GroqReply {
  content: string | null;
  tool_calls: ToolCall[];
}

export async function askGroq(request: GroqRequest, connection: GroqConnection, retry = true): Promise<GroqReply> {
  const { apiKey, signal } = connection;
  if (!apiKey) throw new AiUnavailableError("GROQ_API_KEY is not set.");
  const timeout = AbortSignal.timeout(TIMEOUT_MS);

  let status: number;
  let body: { choices?: Array<{ message?: Partial<GroqReply> }>; error?: { message?: string } } | null;
  try {
    const response = await (connection.fetch ?? fetch)(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        ...request,
        reasoning_effort: "low",
        include_reasoning: false,
        max_completion_tokens: 1500,
      }),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    status = response.status;
    body = await response.json().catch(() => null);
  } catch (error) {
    signal?.throwIfAborted();
    throw new AiUnavailableError("Groq could not be reached.", { cause: error });
  }

  const message = body?.choices?.[0]?.message;
  if (status === 200 && message) return { content: message.content ?? null, tool_calls: message.tool_calls ?? [] };
  // The model sometimes writes a malformed tool call, which Groq rejects with a 400. A second try usually works.
  if (retry && (status === 400 || status >= 500)) return askGroq(request, connection, false);
  throw new AiUnavailableError(`Groq answered ${status}: ${body?.error?.message ?? "no details"}`);
}
