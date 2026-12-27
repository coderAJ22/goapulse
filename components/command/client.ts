import { useEffect, useState, useRef } from "react";
import type { ApiResponse } from "@/types/api";

export const control =
  "block w-full min-w-0 rounded-md border border-slate-300 bg-surface px-3 py-2 text-sm font-normal text-foreground focus:outline-2 focus:outline-ring disabled:opacity-60";

async function request<T>(path: string, method = "GET", body?: unknown) {
  const result = await fetch(path, {
    method,
    cache: "no-store",
    ...(body === undefined
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  if (!result.headers.get("content-type")?.includes("application/json")) {
    throw new Error("Service unavailable. Try refreshing.");
  }
  const response: ApiResponse<T> = await result.json();
  if (!response.success) {
    if (result.status === 401) window.location.reload();
    throw new Error(response.message);
  }
  return response;
}

function message(error: unknown) {
  return error instanceof Error ? error.message : "Unable to load or save data. Please retry.";
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  async function run(action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(message(e));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run };
}

// Keep the last successful response visible during refresh, never across a change of resource.
export function useResource<T>(load: () => Promise<T>, version = 0) {
  const [state, setState] = useState<{ key: typeof load; data?: T; error?: string; version: number }>();
  useEffect(() => {
    let active = true;
    load()
      .then((data) => {
        if (active) setState({ key: load, data, version });
      })
      .catch((e) => {
        if (active)
          setState((old) => ({
            key: load,
            version,
            error: message(e),
            data: old?.key === load ? old.data : undefined,
          }));
      });
    return () => {
      active = false;
    };
  }, [load, version]);
  const current = state?.key === load ? state : undefined;
  return { data: current?.data, error: current?.error, loading: current?.version !== version };
}

export async function api<T>(path: string, method = "GET", body?: unknown) {
  return (await request<T>(path, method, body)).data;
}

export async function allPages<T>(path: string) {
  const rows: T[] = [];
  for (let page = 1; ; page++) {
    const response = await request<T[]>(path + (path.includes("?") ? "&" : "?") + "page=" + page);
    rows.push(...response.data);
    if (!response.data.length || rows.length >= (response.meta?.total ?? 0)) return rows;
  }
}
