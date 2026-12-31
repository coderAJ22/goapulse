"use client";

import { SiteHeader } from "@/components/shared/site-header";
import { CoastHero } from "@/components/shared/coast-hero";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Clock3, MapPin, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

import { Button } from "@/components/shared/ui/button";
import { Card } from "@/components/shared/ui/card";
import { formatTimestamp } from "@/lib/utils/format";

import { allPages, api, useResource } from "@/components/command/client";
import { rows, zoneName } from "@/components/command/data";
import { Drawer, Empty, Notice, State } from "@/components/command/ui";
import { Assignment } from "@/components/field/assignment";
import { ZoneBriefing, ZonePulse } from "@/components/intelligence/zone-briefing";
import type { Briefing } from "@/types/intelligence";
import type { Task, Zone } from "@/types/database";
import { priorities } from "@/app/api/tasks/_lib/workflow";

async function queue(localDemo = false) {
  if (localDemo) {
    const payload = await api<{ tasks: Task[]; zones: Zone[] }>("/api/demo/bootstrap");
    return { tasks: payload.tasks, zones: payload.zones };
  }
  const [tasks, zones] = await Promise.all([
    allPages<Task>("/api/tasks"),
    createClient().from("zones").select("*").eq("is_active", true).returns<Zone[]>(),
  ]);
  return { tasks, zones: rows(zones) };
}
const history = ["verified", "cancelled"];
export function Field({ name, localDemo = false }: { name: string; localDemo?: boolean }) {
  const [version, setVersion] = useState(0);
  const [selected, select] = useState("");
  const [past, setPast] = useState(false);
  const [offline, setOffline] = useState(false);
  const loadQueue = useCallback(() => queue(localDemo), [localDemo]);
  const { data, error, loading } = useResource(loadQueue, version);
  // Conditions are extra help: assignments still work if they cannot load.
  const loadBriefing = useCallback(() => api<Briefing>("/api/intelligence/briefing"), []);
  const briefing = useResource(loadBriefing, version);
  const briefFor = (zoneId?: string) => briefing.data?.zones.find((z) => z.zone_id === zoneId);
  const selectedZone = briefFor(data?.tasks.find((t) => t.id === selected)?.zone_id);
  const refresh = () => setVersion((v) => v + 1);
  useEffect(() => {
    function update() {
      setOffline(!navigator.onLine);
      if (navigator.onLine) refresh();
    }
    setOffline(!navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const tasks = (data?.tasks ?? [])
    .filter((t) => history.includes(t.status) === past)
    .sort((a, b) =>
      past
        ? Date.parse(b.updated_at) - Date.parse(a.updated_at)
        : Number(a.status === "submitted") - Number(b.status === "submitted") ||
          priorities.indexOf(b.priority) - priorities.indexOf(a.priority) ||
          (a.due_at ?? "z").localeCompare(b.due_at ?? "z"),
    );
  return (
    <div className="coastal text-sm tabular-nums">
      <SiteHeader name={name} localDemo={localDemo} />
      <CoastHero
        title="Field"
        accent="assignments"
        tag="Goa · Field operations"
        image="benaulim-beach"
        script="On the ground"
        subtitle="Check your next stop, update progress and submit completion evidence."
      />
      <main className="pp-wrap pp-work pp-field">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-2xl font-semibold tracking-tight">My assignments</h2>
            <p className="mt-1 truncate text-muted-foreground">{name}</p>
          </div>
          <Button
            aria-label="Refresh assignments"
            variant="outline"
            size="icon"
            className="size-11 shrink-0"
            disabled={offline || loading}
            onClick={refresh}
          >
            <RefreshCw className={loading ? "animate-spin" : ""} size={18} />
          </Button>
        </div>
        {offline && (
          <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-900">
            Offline. Reconnect to save changes.
          </p>
        )}
        <div className="grid grid-cols-2 rounded-lg bg-slate-200 p-1">
          {[false, true].map((h) => (
            <button
              key={String(h)}
              aria-pressed={past === h}
              onClick={() => setPast(h)}
              className={
                "min-h-11 rounded-md font-medium " +
                (past === h ? "bg-surface text-primary shadow-sm" : "text-muted-foreground")
              }
            >
              {h ? "History" : "Assigned"}{" "}
              {data && "· " + data.tasks.filter((t) => history.includes(t.status) === h).length}
            </button>
          ))}
        </div>
        <Notice error={error} retry={refresh} />
        {loading && !data && <p role="status">Loading assignments…</p>}
        {data && !error && !tasks.length && (
          <Empty>{past ? "No closed tasks yet." : "No open assignments."}</Empty>
        )}
        <div className="pp-assignments">
          {data &&
            tasks.map((t) => (
              <Card key={t.id}>
                <button
                  className="w-full space-y-3 rounded-lg p-4 text-left hover:bg-blue-50/50"
                  onClick={() => select(t.id)}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <State value={t.status} />
                    <State value={t.priority} />
                    {t.is_demo && (
                      <span className="ml-auto text-xs font-medium text-amber-800">Demo data</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3 text-base font-semibold [overflow-wrap:anywhere]">
                    {t.title}
                    <ChevronRight className="shrink-0 text-primary" size={20} />
                  </div>
                  <div className="space-y-2 text-muted-foreground">
                    <p className="flex items-center gap-2">
                      <MapPin size={16} />
                      {zoneName(data.zones, t.zone_id)}
                    </p>
                    <p className="flex items-center gap-2">
                      <Clock3 size={16} />
                      {past
                        ? "Updated " + formatTimestamp(t.updated_at)
                        : t.due_at
                          ? "Due " + formatTimestamp(t.due_at)
                          : "No deadline"}
                    </p>
                  </div>
                  {!past && <ZonePulse brief={briefFor(t.zone_id)} />}
                </button>
              </Card>
            ))}
        </div>
        {selected && data && (
          <Drawer title="Assignment" close={() => select("")}>
            {selectedZone && (
              <details className="rounded-lg border p-3" open>
                <summary className="cursor-pointer font-semibold">Before you go · conditions here</summary>
                <div className="mt-3">
                  <ZoneBriefing brief={selectedZone} />
                </div>
              </details>
            )}
            <Assignment
              localDemo={localDemo}
              id={selected}
              zones={data.zones}
              refresh={refresh}
              offline={offline}
            />
          </Drawer>
        )}
      </main>
    </div>
  );
}
