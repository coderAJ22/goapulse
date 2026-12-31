import { useCallback } from "react";
import Image from "next/image";
import { ExternalLink, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { api, useResource } from "@/components/command/client";
import type { TaskDetail } from "@/components/command/data";
import type { TaskEvidence, Zone } from "@/types/database";
import { Badge } from "@/components/shared/ui/badge";
import { formatTimestamp } from "@/lib/utils/format";
import { label } from "@/components/command/ui";

export function useTask(id: string, version: number) {
  return useResource(
    useCallback(() => api<TaskDetail>("/api/tasks/" + id), [id]),
    version,
  );
}

export function LocationLink({ lat, lng, name }: { lat: number; lng: number; name: string }) {
  const point = lat + "," + lng;
  return (
    <a
      href={
        "https://www.openstreetmap.org/?mlat=" +
        lat +
        "&mlon=" +
        lng +
        "#map=17/" +
        point.replace(",", "/")
      }
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-2 font-medium text-primary hover:underline"
    >
      <MapPin className="shrink-0" size={17} />
      {name} <ExternalLink size={14} />
    </a>
  );
}

export function TaskLocation({ detail, zones }: { detail: TaskDetail; zones: Zone[] }) {
  const { incident, facility, task } = detail;
  const zone = zones.find((z) => z.id === task.zone_id);
  return (
    <div className="rounded-lg border bg-surface-muted px-4 py-3">
      <div className="font-medium">{zone?.name ?? "Location"}</div>
      {facility && <LocationLink name={facility.name} lat={facility.lat} lng={facility.lng} />}
      {incident?.lat != null && incident.lng != null ? (
        <div>
          <LocationLink name="Open report location" lat={incident.lat} lng={incident.lng} />
        </div>
      ) : (
        !facility &&
        zone && <LocationLink name="Open zone centre" lat={zone.center_lat} lng={zone.center_lng} />
      )}
    </div>
  );
}

export function Photo({ path, bucket }: { path: string; bucket: "incident-photos" | "task-evidence" }) {
  const load = useCallback(async () => {
    const storage = createClient().storage.from(bucket);
    if (path.startsWith("https://") && bucket === "incident-photos") return path;
    const { data, error } = await storage.createSignedUrl(path, 600);
    if (error || !data) throw new Error("Photo unavailable.");
    return data.signedUrl;
  }, [bucket, path]);
  const { data, error } = useResource(load);
  if (!data) return <span className="text-sm text-muted-foreground">{error || "Loading photo…"}</span>;
  if (bucket === "incident-photos" && path.startsWith("https://"))
    return (
      <a className="text-primary underline" href={data} rel="noreferrer" target="_blank">
        Open report photo <ExternalLink size={14} />
      </a>
    );
  return (
    <a href={data} target="_blank" rel="noreferrer" className="block">
      <Image
        src={data}
        unoptimized
        width={640}
        height={400}
        className="max-h-72 w-full rounded-md bg-surface-muted object-contain"
        alt={bucket === "task-evidence" ? "Completion evidence" : "Report photo"}
      />
    </a>
  );
}

export function EvidenceItem({ item }: { item: TaskEvidence }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {label(item.evidence_type)} · {formatTimestamp(item.created_at)}
        </span>
        <Badge variant={item.verified === null ? "default" : item.verified ? "primary" : "warning"}>
          {item.verified === null ? "Unreviewed" : item.verified ? "Approved" : "Rejected"}
        </Badge>
      </div>
      {item.media_url && <Photo path={item.media_url} bucket="task-evidence" />}
      {item.notes && <p className="whitespace-pre-wrap leading-6">{item.notes}</p>}
      {item.review_notes && (
        <p className="rounded-md bg-surface-muted p-3">
          <strong>Review</strong> · {item.review_notes}
        </p>
      )}
    </div>
  );
}
