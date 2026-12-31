import Image from "next/image";
import {
  ChevronRight,
  ClipboardList,
  MapPin,
  UsersRound,
  TriangleAlert,
  Warehouse,
  Compass,
  Map,
  Inbox,
} from "lucide-react";
import { time } from "@/lib/administration/model";
import { type Entry, kinds } from "./records";
const icons = {
  profiles: UsersRound,
  places: MapPin,
  zones: Map,
  destinations: Compass,
  incidents: TriangleAlert,
  tasks: ClipboardList,
  facilities: Warehouse,
};
const tones = {
  profiles: "blue",
  places: "green",
  zones: "blue",
  destinations: "blue",
  incidents: "orange",
  tasks: "violet",
  facilities: "green",
};
function IconFor({ row }: { row: Entry }) {
  const I = icons[row.table];
  if (row.table === "places" && row.image?.startsWith("/images/explore/"))
    return <Image className="ad-thumb" src={row.image} alt="" width={46} height={40} unoptimized />;
  return (
    <span className={"ad-symbol " + tones[row.table]}>
      <I size={18} />
    </span>
  );
}
export function Pill({ text }: { text: string }) {
  return (
    <span className="ad-pill" data-state={text.toLowerCase()}>
      {text}
    </span>
  );
}
export function RecordList({
  rows,
  open,
  compact = false,
}: {
  rows: Entry[];
  open: (r: Entry) => void;
  compact?: boolean;
}) {
  if (!rows.length)
    return (
      <div className="ad-empty">
        <Inbox /> {compact ? "No outstanding items" : "No matching records"}
      </div>
    );
  const table = rows[0].table;
  return (
    <div className={"ad-list" + (compact ? " compact" : "")}>
      <div className="ad-line ad-labels">
        <span>{compact ? "Item" : kinds[table]}</span>
        <span>{compact ? "Type" : "Area"}</span>
        <span>
          {compact
            ? "Priority"
            : table === "zones"
              ? "Capacity"
              : table === "profiles"
                ? "Role"
                : table === "places"
                  ? "Listing"
                  : "Status"}
        </span>
        {!compact && <span>Updated · IST</span>}
      </div>
      {rows.map((r) => (
        <button key={r.table + r.id} className="ad-line" onClick={() => open(r)}>
          <span className="ad-item">
            <IconFor row={r} />
            <span>
              <strong>{r.title}</strong>
              <small>
                {r.sub}
                {!compact && r.priority && " · " + r.priority}
              </small>
            </span>
          </span>
          <span className="ad-area">{compact ? kinds[r.table] : r.area}</span>
          <span>
            <Pill text={compact ? r.priority || r.state : r.state} />
          </span>
          {!compact && <span className="ad-when">{r.updated ? time(r.updated) : "—"}</span>}
          <ChevronRight size={16} />
        </button>
      ))}
    </div>
  );
}
export function Timeline({ rows, open }: { rows: Entry[]; open: (r: Entry) => void }) {
  return (
    <div className="ad-timeline">
      {rows.length ? (
        rows.map((r) => (
          <button key={r.table + r.id} onClick={() => open(r)}>
            <IconFor row={r} />
            <span>
              <strong>{r.title}</strong>
              <small>
                {r.state} · {r.updated ? time(r.updated) + " IST" : "Time unknown"}
              </small>
            </span>
          </button>
        ))
      ) : (
        <div className="ad-empty">No recent activity</div>
      )}
    </div>
  );
}
