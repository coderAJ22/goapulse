"use client";

import { useEffect, useSyncExternalStore } from "react";

/** What the open page tells the assistant, which lives in the root layout. */
export interface AssistantPageContext {
  zone: { slug: string; name: string } | null;
  isDemo: boolean;
}

// The data in this build is generated, so assume so until a page says otherwise.
const NO_PAGE: AssistantPageContext = { zone: null, isDemo: true };

let current = NO_PAGE;
const listeners = new Set<() => void>();

function publish(next: AssistantPageContext) {
  current = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useAssistantPageContext(): AssistantPageContext {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => NO_PAGE
  );
}

/** Lets a page with a selected zone tell the assistant what "here" means. */
export function useShareWithAssistant(slug: string | undefined, name: string | undefined, isDemo: boolean) {
  useEffect(() => {
    publish({ zone: slug && name ? { slug, name } : null, isDemo });
    return () => publish(NO_PAGE);
  }, [slug, name, isDemo]);
}
