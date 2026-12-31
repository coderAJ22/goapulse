import { z } from "zod";
import { getLocalAnalyses } from "@/lib/demo/local-intelligence";
import { getLocalStore, isLocalDemoMode } from "@/lib/demo/local-store";
import { buildBriefing } from "@/lib/intelligence/briefing";
import {
  destinationSchema,
  getViewer,
  handle,
  parseQuery,
  validationError,
} from "@/lib/intelligence/http";
import * as repo from "@/lib/intelligence/repository";
import { analyzeZone, rankZones } from "@/lib/intelligence/zone-analysis";
import { fetchZoneWeather } from "@/lib/intelligence/weather";
import { getCurrentPageProfile } from "@/lib/supabase/page-guard";
import { apiSuccess } from "@/lib/utils/api-response";
import type { Task } from "@/types/database";

const querySchema = z.object({ destination: destinationSchema });
const WEEK_MS = 7 * 24 * 3_600_000;

export async function GET(request: Request) {
  return handle(async () => {
    const query = parseQuery(request, querySchema);
    if (!query.success) return validationError(query.error);
    const now = new Date();
    const ready = (data: ReturnType<typeof buildBriefing>) =>
      apiSuccess(data, "Briefing loaded.", { meta: { source: data.is_demo ? "demo" : "computed" } });

    if (isLocalDemoMode(request)) {
      const profile = await getCurrentPageProfile();
      const staff = !!profile && profile.role !== "tourist";
      const { destination, analyses, snapshots } = await getLocalAnalyses(query.data.destination, {
        includeWeather: true,
        now,
      });
      const store = getLocalStore();
      const own = <T extends { destination_id: string }>(rows: T[]) =>
        rows.filter((row) => row.destination_id === destination.id);
      return ready(
        buildBriefing({
          destination,
          analyses,
          snapshots,
          places: own(store.places),
          facilities: own(store.facilities),
          incidents: own(store.incidents),
          tasks: own(store.tasks),
          staff,
          now,
        }),
      );
    }

    const { db, staff } = await getViewer();
    const destination = await repo.getDestination(db, query.data.destination);
    const zones = await repo.getZones(db, destination.id);
    const [recent, week, places, facilities, incidents, tasks, weather] = await Promise.all([
      repo.getRecentSnapshots(db, zones),
      repo.getScoresBetween(db, destination.id, new Date(now.getTime() - WEEK_MS), now),
      repo.getPlaces(db, destination.id),
      repo.getFacilities(db, destination.id),
      staff ? repo.getActiveIncidents(db, destination.id) : [],
      staff ? db.from("tasks").select("*").eq("destination_id", destination.id).returns<Task[]>() : null,
      fetchZoneWeather(zones),
    ]);
    if (tasks?.error) throw new repo.IntelligenceError("INTERNAL_ERROR", "Could not load tasks.");
    const analyses = rankZones(
      zones.map((zone) => analyzeZone(zone, recent.get(zone.id) ?? [], now, weather.get(zone.id))),
    );
    // Recent full rows drive the outlook; the week of scores drives "compared with usual".
    const latest = [...recent.values()].flat();
    const known = new Set(latest.map((s) => `${s.zone_id}|${s.recorded_at}`));
    const older = week.filter((s) => !known.has(`${s.zone_id}|${s.recorded_at}`));
    return ready(
      buildBriefing({
        destination,
        analyses,
        snapshots: [...latest, ...(older as typeof latest)],
        places,
        facilities,
        incidents,
        tasks: tasks?.data ?? [],
        staff,
        now,
      }),
    );
  });
}
