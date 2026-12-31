"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, MapPin, MessageCircle, Send, Square, X } from "lucide-react";
import { useAssistantPageContext } from "./assistant-page-context";
import { Button } from "@/components/shared/ui/button";
import { MAX_ANSWER_LENGTH, MAX_MESSAGES, MAX_QUESTION_LENGTH } from "@/lib/intelligence/assistant/limits";
import type { ApiErrorResponse } from "@/types/api";
import type { AssistantBasis, AssistantEvent, AssistantMessage, AssistantPlaceLink } from "@/types/intelligence";

interface Turn {
  question: string;
  answer: string;
  status: string | null;
  error: string | null;
  places: AssistantPlaceLink[];
  pages: AssistantPlaceLink[];
  basis: AssistantBasis | null;
}

const BASIS_LABELS: Record<AssistantBasis, string> = {
  ai: "AI answer",
  ai_web: "AI answer, using a web search",
  built_in: "Built-in answer",
};

const THINKING = "Thinking";
const FAILED = "The assistant can't be reached. Check the connection and try again.";

const STARTERS = [
  "Where is it quiet right now?",
  "Where should I go instead of Baga Beach?",
  "Which places are good for families?",
  "Show me some hidden gems",
  "Is this data real?",
  "Take me to the map",
  "How do I report litter?",
];

function applyEvent(turn: Turn, event: AssistantEvent): Turn {
  switch (event.type) {
    case "status":
      return { ...turn, status: event.text };
    case "text":
      return { ...turn, status: null, answer: turn.answer + event.text };
    case "done":
      return { ...turn, status: null, places: event.places, pages: event.pages ?? [], basis: event.basis };
    case "error":
      return { ...turn, status: null, answer: "", error: event.message };
  }
}

/** Earlier questions that got an answer, trimmed to what the route accepts. */
function toMessages(turns: Turn[], question: string): AssistantMessage[] {
  const answered = turns.filter((t) => t.answer.trim() && !t.error).slice(-(MAX_MESSAGES - 1) / 2);
  return [
    ...answered.flatMap((t): AssistantMessage[] => [
      { role: "user", content: t.question },
      { role: "assistant", content: t.answer.slice(0, MAX_ANSWER_LENGTH) },
    ]),
    { role: "user", content: question },
  ];
}

async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<AssistantEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) if (line) yield JSON.parse(line) as AssistantEvent;
    if (done) return;
  }
}

export function AssistantPanel({ usesAi }: { usesAi: boolean }) {
  const { zone, isDemo } = useAssistantPageContext();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [answering, setAnswering] = useState(false);
  const request = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const last = turns[turns.length - 1];

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [turns, open]);

  function close() {
    setOpen(false);
    // The opener is hidden until this render finishes.
    requestAnimationFrame(() => opener.current?.focus());
  }

  /** The chat stays open on a wide screen. On a phone it covers the page, so it gets out of the way. */
  function goTo(href: string) {
    router.push(href);
    if (window.matchMedia("(max-width: 639px)").matches) setOpen(false);
  }

  async function ask(text: string) {
    const question = text.trim();
    if (!question || answering) return;
    const messages = toMessages(turns, question);
    const controller = new AbortController();
    request.current = controller;
    const update = (event: AssistantEvent) =>
      setTurns((all) => [...all.slice(0, -1), applyEvent(all[all.length - 1], event)]);

    setDraft("");
    setAnswering(true);
    setTurns((all) => [...all, { question, answer: "", status: THINKING, error: null, places: [], pages: [], basis: null }]);
    input.current?.focus();
    try {
      const response = await fetch("/api/intelligence/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages, zone: zone?.slug }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const failure = (await response.json().catch(() => null)) as ApiErrorResponse | null;
        update({ type: "error", message: failure?.message ?? FAILED });
        return;
      }
      let finished = false;
      for await (const event of readEvents(response.body)) {
        update(event);
        finished = event.type === "done" || event.type === "error";
      }
      if (!finished) update({ type: "error", message: FAILED });
    } catch {
      update({ type: "error", message: controller.signal.aborted ? "Stopped." : FAILED });
    } finally {
      setAnswering(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void ask(draft);
  }

  if (!open) {
    return (
      <>
      {/* Room to scroll the end of a page out from under the button. */}
      <div aria-hidden className="h-20" />
      <Button
        ref={opener}
        size="lg"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-40 rounded-full shadow-lg sm:bottom-6 sm:right-6"
      >
        <MessageCircle aria-hidden className="h-5 w-5" />
        Ask anything
      </Button>
      </>
    );
  }

  return (
    <section
      role="dialog"
      aria-labelledby="assistant-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
      className="fixed inset-0 z-50 flex flex-col bg-[var(--surface)] sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(38rem,calc(100dvh-3rem))] sm:w-96 sm:rounded-2xl sm:border sm:border-[var(--border)] sm:shadow-xl"
    >
      <header className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
        <div className="min-w-0">
          <h2 id="assistant-title" className="text-sm font-semibold">
            Ask anything
          </h2>
          {zone ? <p className="truncate text-xs text-[var(--muted-foreground)]">Viewing {zone.name}</p> : null}
        </div>
        <Button variant="ghost" size="icon" aria-label="Close" onClick={close}>
          <X aria-hidden className="h-4 w-4" />
        </Button>
      </header>

      <div ref={log} className="flex-1 space-y-5 overflow-y-auto px-4 py-4 text-sm leading-6">
        {turns.length === 0 ? (
          <div className="space-y-3">
            <p>Ask where it is quiet, how to do something here, or to be taken to a page.</p>
            <ul className="space-y-2">
              {STARTERS.map((starter) => (
                <li key={starter}>
                  <button
                    type="button"
                    onClick={() => void ask(starter)}
                    className="min-h-11 w-full rounded-lg border border-[var(--border)] px-3 py-2 text-left font-medium transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                  >
                    {starter}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {turns.map((turn, index) => (
          <div key={index} className="space-y-3">
            <p className="ml-auto w-fit max-w-[85%] break-words rounded-lg bg-[var(--primary)] px-3 py-2 text-[var(--primary-foreground)]">
              <span className="sr-only">You asked: </span>
              {turn.question}
            </p>
            {turn.answer ? <p className="whitespace-pre-line break-words">{turn.answer}</p> : null}
            {turn.status ? (
              <p className="animate-pulse text-[var(--muted-foreground)] motion-reduce:animate-none">{turn.status}…</p>
            ) : null}
            {turn.error ? <p className="rounded-lg bg-[var(--surface-muted)] px-3 py-2">{turn.error}</p> : null}
            {turn.basis ? <p className="text-xs text-[var(--muted-foreground)]">{BASIS_LABELS[turn.basis]}</p> : null}
            {turn.pages.map((page) => (
              <Button key={page.href} className="w-full justify-between rounded-full" onClick={() => goTo(page.href)}>
                Open {page.name}
                <ArrowRight aria-hidden className="h-4 w-4" />
              </Button>
            ))}
            {turn.places.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {turn.places.map((place) => (
                  <li key={place.href}>
                    <button
                      type="button"
                      onClick={() => goTo(place.href)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border)] px-3 text-xs font-medium text-[var(--primary)] hover:bg-[var(--surface-muted)]"
                    >
                      <MapPin aria-hidden className="h-3.5 w-3.5" />
                      {place.name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ))}
      </div>
      {/* Read out once complete, not word by word. */}
      <p role="status" className="sr-only">
        {last && !answering ? (last.error ?? last.answer) : ""}
      </p>

      <form onSubmit={submit} className="border-t border-[var(--border)] px-4 pb-3 pt-3">
        <div className="flex gap-2">
          <label htmlFor="assistant-question" className="sr-only">
            Your question
          </label>
          <input
            ref={input}
            id="assistant-question"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={MAX_QUESTION_LENGTH}
            autoComplete="off"
            placeholder="Ask a question"
            className="h-11 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-base sm:text-sm"
          />
          {answering ? (
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Stop"
              className="h-11 w-11"
              onClick={() => request.current?.abort()}
            >
              <Square aria-hidden className="h-4 w-4" />
            </Button>
          ) : (
            <Button type="submit" size="icon" aria-label="Send" className="h-11 w-11" disabled={!draft.trim()}>
              <Send aria-hidden className="h-4 w-4" />
            </Button>
          )}
        </div>
        <p className="mt-2 text-xs leading-5 text-[var(--muted-foreground)]">
          {isDemo ? "Crowd data is simulated for this demo. " : ""}
          {usesAi
            ? "AI answers can be wrong. Questions go to Groq, so leave out personal details."
            : "Answers are pre-written or read from this site's data."}
        </p>
      </form>
    </section>
  );
}
