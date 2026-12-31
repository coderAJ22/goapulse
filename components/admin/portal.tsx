"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Clock3,
  ClipboardList,
  Compass,
  Database,
  Download,
  Globe2,
  LayoutDashboard,
  LockKeyhole,
  MapPin,
  Menu,
  PanelLeft,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  TriangleAlert,
  UsersRound,
  Warehouse,
  Wrench,
  X,
} from "lucide-react";
import { GoaPulseLogo } from "@/components/shared/goa-pulse-logo";
import { SignOut } from "@/components/command/sign-out";
import { sections, time, type Section, type Snapshot } from "@/lib/administration/model";
import { csvFile, kinds, records, type Entry, type Kind } from "./records";
import { Editor, type Panel, type Save } from "./editor";
import { Overview } from "./overview";
import { RecordList, Timeline, Pill } from "./rows";

const icons = [
  LayoutDashboard,
  UsersRound,
  Compass,
  Warehouse,
  TriangleAlert,
  ClipboardList,
  Clock3,
  Activity,
];
const tabs = [
  "overview",
  "people",
  "destinations",
  "facilities",
  "incidents",
  "tasks",
  "activity",
  "health",
];
const sources: Partial<Record<Section, Kind>> = {
  "People & roles": "profiles",
  Facilities: "facilities",
  Incidents: "incidents",
  "Field tasks": "tasks",
};
const descriptions = [
  "",
  "Manage account roles and staff assignments.",
  "Manage destinations, zone capacity and visitor guides.",
  "Check service availability and update facility information.",
  "Review reports, set severity and dispatch field teams.",
  "Track assignments and create new work for field teams.",
  "Latest record updates, ordered by time.",
  "Connection status and data freshness for this workspace.",
];
function initials(s: string) {
  return s
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
function matches(r: Entry, q: string) {
  return [r.title, r.sub, r.state, r.area, r.priority, kinds[r.table]]
    .join(" ")
    .toLowerCase()
    .includes(q.trim().toLowerCase());
}
function Sheet({
  title,
  children,
  close,
  kind = "editor",
  busy = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  kind?: string;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    d.showModal();
    return () => {
      d.close();
      document.body.style.overflow = prev;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={"ad-sheet " + kind}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) close();
      }}
    >
      <div>
        <div className="ad-between ad-sheet-title">
          <h2>{title}</h2>
          <button disabled={busy} className="ad-icon" aria-label="Close panel" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Health({ data }: { data: Snapshot }) {
  const local = data.mode === "sample";
  const last = data.readings
    .map((r) => r.recorded_at)
    .sort()
    .at(-1);
  const items = [
    {
      title: "Administration API",
      status: "Connected",
      info: "Workspace loaded at " + time(data.captured) + " IST.",
      Icon: Server,
    },
    {
      title: "Data storage",
      status: local ? "Demo session" : "Connected",
      info: local
        ? "In-memory sample records reset when the server restarts."
        : "Supabase returned the records in this workspace.",
      Icon: Database,
    },
    {
      title: "Account access",
      status: local ? "Demo session" : "Administrator",
      info: local
        ? "Simulated roles are enabled for this local session."
        : "This session passed the server’s admin role check.",
      Icon: LockKeyhole,
    },
    {
      title: "Catalog editing",
      status: data.catalogWrite ? "Enabled" : "Read only",
      info: local
        ? "Changes affect sample data only."
        : data.catalogWrite
          ? "The server has catalog write credentials."
          : "Configure the server-side Supabase administrator client to edit places and facilities.",
      Icon: Wrench,
    },
    {
      title: "Pressure readings",
      status: !last
        ? "No readings"
        : Date.parse(data.captured) - Date.parse(last) > 3600000
          ? "Stale"
          : "Recent",
      info: last
        ? "Latest reading " + time(last) + " IST. " + data.readings.length + " available readings."
        : "No pressure readings were returned.",
      Icon: Activity,
    },
    {
      title: "Public destinations",
      status: data.destinations.length ? "Active" : "Unavailable",
      info:
        data.destinations.length +
        " active destinations and " +
        data.zones.length +
        " zones returned.",
      Icon: Globe2,
    },
  ];
  const modules = [
    {
      name: "Explore",
      href: "/explore",
      summary: data.places.length + " visitor guides across " + data.zones.length + " zones",
      Icon: Compass,
    },
    {
      name: "Itinerary planner",
      href: "/explore/planner",
      summary: "Uses destination records and pressure scores to suggest stops",
      Icon: MapPin,
    },
    {
      name: "Intelligence",
      href: "/intelligence",
      summary: "Inspect zone pressure, alternative places and recommendations",
      Icon: Activity,
    },
    {
      name: "Command Centre",
      href: "/command",
      summary: "Manage incidents and review field evidence",
      Icon: ShieldCheck,
    },
    {
      name: "Field operations",
      href: local ? "/field" : "#tasks",
      summary: local
        ? "Preview the field worker’s task list"
        : "Manage assignments here. The Field app requires a field worker account.",
      Icon: ClipboardList,
    },
  ];
  return (
    <>
      <div className="ad-health">
        {items.map(({ title, status, info, Icon }) => (
          <section key={title} className="ad-card">
            <div className="ad-between">
              <span className="ad-symbol blue">
                <Icon size={22} />
              </span>
              <Pill text={status} />
            </div>
            <h2>{title}</h2>
            <p>{info}</p>
          </section>
        ))}
      </div>
      <section className="ad-card ad-modules">
        <div className="ad-between ad-padded">
          <h2>Platform modules</h2>
        </div>
        {modules.map(({ name, href, summary, Icon }) => (
          <a href={href} key={name} className="ad-item">
            <span className="ad-symbol blue">
              <Icon size={18} />
            </span>
            <span>
              <strong>{name}</strong>
              <small>{summary}</small>
            </span>
            <ArrowUpRight size={16} />
          </a>
        ))}
      </section>
    </>
  );
}
export function AdminPortal({ initial }: { initial: Snapshot }) {
  const [data, setData] = useState(initial);
  const [section, setSection] = useState<Section>("Overview");
  const [scope, setScope] = useState(
    initial.destinations.find((d) => d.slug === "goa")?.id || initial.destinations[0]?.id || "",
  );
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("");
  const [category, setCategory] = useState<"destinations" | "places" | "zones">("places");
  const [page, setPage] = useState(0),
    [collapsed, collapse] = useState(false);
  const [dialog, show] = useState<Panel | "search" | "alerts" | "menu" | "account" | null>(null);
  const [lookup, find] = useState("");
  const [busy, setBusy] = useState(false),
    [problem, setProblem] = useState(""),
    [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const all = records(data, scope);
  const sampleStart =
    data.mode === "sample" ? data.profiles.find((p) => p.id === data.actor.id)?.created_at : null;
  const activity = all
    .filter(
      (item) =>
        item.updated &&
        (["tasks", "incidents", "facilities"].includes(item.table) || item.updated !== sampleStart),
    )
    .sort((a, b) => Date.parse(b.updated!) - Date.parse(a.updated!));
  const queue = all
    .filter((e) => e.attention !== undefined)
    .sort(
      (a, b) =>
        a.attention! - b.attention! || Date.parse(b.updated || "") - Date.parse(a.updated || ""),
    );
  const selected = section === "Destinations" ? category : sources[section];
  const list = section === "Activity" ? activity : all.filter((r) => r.table === selected);
  const states = Array.from(new Set(list.map((x) => x.state))).sort();
  const rows = list.filter((r) => (!filter || r.state === filter) && matches(r, query));
  const pages = Math.max(1, Math.ceil(rows.length / 10)),
    current = Math.min(page, pages - 1);
  const slice = rows.slice(current * 10, current * 10 + 10);
  const demo = data.mode === "sample";
  const isSample =
    demo || data.destinations.some((d) => d.is_demo) || data.readings.some((r) => r.is_demo);
  const step = sections.indexOf(section);
  const active = data.destinations.find((d) => d.id === scope);
  const resetList = useCallback(() => {
    setQuery("");
    setFilter("");
    setPage(0);
  }, []);
  const close = useCallback(() => {
    show(null);
    setProblem("");
    find("");
  }, []);
  function open(e: Panel) {
    close();
    show(e);
  }
  const change = useCallback(
    (next: Section) => {
      setSection(next);
      resetList();
      close();
      window.scrollTo(0, 0);
    },
    [resetList, close],
  );
  function go(next: Section) {
    const hash = "#" + tabs[sections.indexOf(next)];
    if (location.hash === hash) change(next);
    else window.location.hash = hash;
  }
  useEffect(() => {
    function navigate() {
      const n = tabs.indexOf(location.hash.slice(1));
      change(sections[Math.max(0, n)]);
    }
    navigate();
    window.addEventListener("hashchange", navigate);
    function keyboard(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector("dialog[open]")) show("search");
      }
    }
    window.addEventListener("keydown", keyboard);
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("keydown", keyboard);
    };
  }, [change]);
  useEffect(() => {
    if (!success) return;
    const t = setTimeout(() => setSuccess(""), 3500);
    return () => clearTimeout(t);
  }, [success]);
  async function read() {
    const response = await fetch("/api/admin", { cache: "no-store" });
    if (response.status === 401 || response.status === 403) {
      location.replace("/admin");
      throw Error("Access changed.");
    }
    const reply = await response.json();
    if (!response.ok || !reply.success) throw Error(reply.message || "Unable to refresh.");
    setData(reply.data);
    setFilter((f) => (f && records(reply.data, scope).some((row) => row.state === f) ? f : ""));
  }
  async function refresh() {
    setBusy(true);
    setProblem("");
    try {
      await read();
      setSuccess("Updated just now.");
    } catch {
      setProblem("Unable to refresh. Showing the last available records.");
    } finally {
      setBusy(false);
    }
  }
  const save: Save = async (url, body, message) => {
    setProblem("");
    setSaving(true);
    try {
      const response = await fetch(url, {
        method: url === "/api/tasks" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (
        response.status === 401 ||
        (response.status === 403 && url === "/api/admin" && !(await fetch("/api/admin")).ok)
      ) {
        location.replace("/admin");
        return;
      }
      const result = await response.json();
      if (!result.success || !response.ok) throw Error(result.message || "Unable to save.");
      close();
      setFilter("");
      setSuccess(message);
      try {
        await read();
      } catch {
        setProblem("Saved. Refresh the portal to see the new values.");
      }
    } catch (e) {
      setProblem(
        e instanceof Error
          ? e.message
          : "Connection interrupted. Check the latest records before retrying.",
      );
    } finally {
      setSaving(false);
    }
  };
  const nav = (
    <nav aria-label="Portal sections">
      {sections.map((title, i) => {
        const Icon = icons[i];
        const alerts = all.filter(
          (x) => x.table === "incidents" && x.attention !== undefined,
        ).length;
        return (
          <div key={title}>
            {[0, 4, 6].includes(i) && (
              <small>{i === 0 ? "Workspace" : i === 4 ? "Operations" : "System"}</small>
            )}
            <a
              href={"#" + tabs[i]}
              aria-current={title === section ? "page" : undefined}
              title={title}
              onClick={(e) => {
                e.preventDefault();
                go(title);
              }}
            >
              <Icon size={19} />
              <span>{title}</span>
              {i === 4 && alerts > 0 && <b>{alerts}</b>}
            </a>
          </div>
        );
      })}
    </nav>
  );
  const exits = (
    <div className="ad-exits">
      <Link href="/command" title="Command Centre">
        <ShieldCheck size={18} />
        <span>Command Centre</span>
        <ArrowUpRight size={15} />
      </Link>
      <Link href="/" title="Back to website">
        <ArrowLeft size={18} />
        <span>Back to website</span>
      </Link>
    </div>
  );
  const searchResults = all.filter((r) => matches(r, lookup)).slice(0, 40);
  return (
    <div className="admin-shell" data-compact={collapsed}>
      <aside className="ad-sidebar">
        <Link href="/" className="ad-brand" title="Back to website">
          <GoaPulseLogo />
          <ShieldCheck size={28} />
        </Link>
        {nav}
        {exits}
      </aside>
      <div className="ad-main">
        <header className="ad-top">
          <button
            aria-label="Toggle sidebar"
            className="ad-icon ad-desktop"
            onClick={() => collapse(!collapsed)}
          >
            <PanelLeft size={19} />
          </button>
          <button aria-label="Open menu" className="ad-icon ad-mobile" onClick={() => show("menu")}>
            <Menu size={22} />
          </button>
          <Link href="/" className="ad-mobile ad-top-logo">
            <GoaPulseLogo />
          </Link>
          <div className="ad-breadcrumb">
            Admin portal <ChevronRight size={15} />
            <strong>{section}</strong>
          </div>
          <button
            className="ad-lookup"
            aria-label="Search portal… Ctrl K"
            onClick={() => {
              find("");
              show("search");
            }}
          >
            <Search size={17} />
            <span>Search portal…</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button
            className="ad-icon ad-bell"
            aria-label={"View alerts, " + queue.length + " items"}
            onClick={() => show("alerts")}
          >
            <Bell size={20} />
            {queue.length > 0 && <i />}
          </button>
          <button className="ad-user" title="Administrator account" onClick={() => show("account")}>
            <b>{initials(data.actor.name)}</b>
            <span>
              {data.actor.name}
              <small>Administrator</small>
            </span>
            <span className="ad-mobile sr-only">Administrator account</span>
            <ChevronDown size={16} />
          </button>
        </header>
        <main className="ad-work">
          <div className="ad-heading">
            <div>
              <div className="ad-title">
                <h1>{section === "Overview" ? "Platform overview" : section}</h1>
                {isSample && (
                  <span className="ad-demo">{demo ? "Demo data" : "Includes sample data"}</span>
                )}
              </div>
              <div className="ad-caption">
                {step === 0 ? (
                  <>
                    <MapPin size={15} />
                    <select
                      aria-label="Destination scope"
                      value={scope}
                      onChange={(e) => setScope(e.target.value)}
                    >
                      {data.destinations.length !== 1 && <option value="">All destinations</option>}
                      {data.destinations.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}, {d.country}
                        </option>
                      ))}
                    </select>
                    <span>·</span>Updated {time(data.captured, false)} IST
                  </>
                ) : (
                  descriptions[step]
                )}
              </div>
            </div>
            <div className="ad-actions">
              <button
                className="ad-icon ad-refresh"
                title="Refresh data"
                aria-label="Refresh data"
                disabled={busy || saving}
                onClick={refresh}
              >
                <RefreshCw size={17} />
              </button>
              {section !== "System health" && (
                <button
                  className={step === 5 ? "ad-secondary" : "ad-primary"}
                  disabled={!(step === 0 ? all : rows).length}
                  onClick={() => csvFile(step === 0 ? all : rows, section)}
                >
                  <Download size={17} />
                  Export CSV
                </button>
              )}
              {step === 5 && (
                <button className="ad-primary" onClick={() => open("new")}>
                  <Plus size={17} />
                  New task
                </button>
              )}
            </div>
          </div>
          {problem && !dialog && (
            <div className="ad-warning" role="alert">
              {problem}
            </div>
          )}
          {data.partial.length > 0 && (
            <p className="ad-note">
              Showing a limited sample of {data.partial.join(", ")}. Counts and exports include the
              loaded records only.
            </p>
          )}
          {step === 0 ? (
            <Overview
              data={data}
              scope={scope}
              activity={activity}
              queue={queue}
              go={go}
              open={open}
              zones={all.filter((r) => r.table === "zones")}
              alerts={() => show("alerts")}
            />
          ) : step === 7 ? (
            <Health data={data} />
          ) : (
            <section className="ad-card ad-browser">
              {step === 2 && (
                <div className="ad-tabs">
                  {(["places", "zones", "destinations"] as const).map((t) => (
                    <button
                      key={t}
                      aria-pressed={category === t}
                      onClick={() => {
                        setCategory(t);
                        resetList();
                      }}
                    >
                      {t[0].toUpperCase() + t.slice(1)}
                    </button>
                  ))}
                </div>
              )}
              <div className="ad-toolbar">
                <label>
                  <Search size={17} />
                  <input
                    aria-label="Search records"
                    type="search"
                    placeholder={"Search " + (selected || "activity") + "…"}
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPage(0);
                    }}
                  />
                </label>
                {data.destinations.length > 1 && (
                  <select
                    aria-label="Filter by destination"
                    value={scope}
                    onChange={(e) => {
                      setScope(e.target.value);
                      resetList();
                    }}
                  >
                    <option value="">All destinations</option>
                    {data.destinations.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                )}
                {states.length > 1 && selected !== "zones" && (
                  <select
                    aria-label="Filter records"
                    value={filter}
                    onChange={(e) => {
                      setFilter(e.target.value);
                      setPage(0);
                    }}
                  >
                    <option value="">
                      All {step === 1 ? "roles" : step === 2 ? "listings" : "statuses"}
                    </option>
                    {states.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                )}
                {(query || filter) && (
                  <button className="ad-action" onClick={resetList}>
                    Clear
                  </button>
                )}
              </div>
              {step === 6 ? (
                <div className="space-y-6">
                  <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-white">
                    <div className="border-b border-[var(--border)] px-4 py-3">
                      <h3 className="text-sm font-semibold text-[var(--foreground)]">
                        Audit log ({(data.auditLog ?? []).length})
                      </h3>
                    </div>
                    {(data.auditLog ?? []).length === 0 ? (
                      <p className="px-4 py-4 text-sm text-[var(--muted-foreground)]">
                        No audit events recorded yet.
                      </p>
                    ) : (
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[var(--surface-muted)] text-[var(--muted-foreground)]">
                          <tr>
                            <th className="px-4 py-2 font-medium">Time (IST)</th>
                            <th className="px-4 py-2 font-medium">Actor</th>
                            <th className="px-4 py-2 font-medium">Action</th>
                            <th className="px-4 py-2 font-medium">Details</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                          {(data.auditLog ?? []).slice(0, 50).map((entry) => (
                            <tr key={entry.id}>
                              <td className="whitespace-nowrap px-4 py-2 tabular-nums text-[var(--muted-foreground)]">
                                {time(entry.created_at)}
                              </td>
                              <td className="px-4 py-2 font-medium text-[var(--foreground)]">
                                {entry.actor}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2">
                                <span className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[11px]">
                                  {entry.action}
                                </span>
                              </td>
                              <td className="px-4 py-2 text-[var(--muted-foreground)]">
                                {entry.details}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                  <Timeline rows={slice} open={open} />
                </div>
              ) : (
                <RecordList rows={slice} open={open} />
              )}
              <div className="ad-between ad-pagination">
                <span>
                  {rows.length ? current * 10 + 1 : 0}–{current * 10 + slice.length} of{" "}
                  {rows.length} records
                </span>
                <div>
                  <button
                    className="ad-icon"
                    aria-label="Previous page"
                    disabled={!current}
                    onClick={() => setPage(current - 1)}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    className="ad-icon"
                    aria-label="Next page"
                    disabled={current >= pages - 1}
                    onClick={() => setPage(current + 1)}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </section>
          )}
          <footer>
            PlacePulse administration · {active?.name || "All destinations"} ·{" "}
            {demo ? "Local demo · Changes reset on server restart" : "Connected workspace"}
          </footer>
        </main>
      </div>
      {success && (
        <div className="ad-toast" role="status">
          <Check size={17} />
          {success}
        </div>
      )}
      {dialog === "menu" ? (
        <Sheet title="Admin portal" kind="menu" close={close}>
          {nav}
          {exits}
        </Sheet>
      ) : dialog === "search" ? (
        <Sheet title="Search portal" close={close} kind="search">
          <div className="ad-edit">
            <input
              type="search"
              autoFocus
              placeholder="Find people, places, incidents or tasks"
              aria-label="Search all records"
              value={lookup}
              onChange={(e) => find(e.target.value)}
            />
          </div>
          {searchResults.length ? (
            <RecordList rows={searchResults} compact open={open} />
          ) : (
            <p className="ad-empty">No matching records</p>
          )}
        </Sheet>
      ) : dialog === "alerts" ? (
        <Sheet title="Needs attention" close={close}>
          <RecordList rows={queue} compact open={open} />
        </Sheet>
      ) : dialog === "account" ? (
        <Sheet title="Administrator account" close={close}>
          <div className="ad-edit">
            <h3>{data.actor.name}</h3>
            <p>
              {demo
                ? "This local preview uses simulated data. Use fictional information only."
                : "Signed in as an administrator."}
            </p>
            {exits}
            {!demo && <SignOut />}
          </div>
        </Sheet>
      ) : (
        dialog && (
          <Sheet
            key={dialog === "new" ? "new" : dialog.id}
            title={dialog === "new" ? "New field task" : kinds[dialog.table] + " details"}
            close={close}
            busy={saving}
          >
            <Editor data={data} panel={dialog} scope={scope} save={save} busy={saving} />
            {problem && (
              <p className="ad-warning" role="alert">
                {problem}
              </p>
            )}
          </Sheet>
        )
      )}
    </div>
  );
}
