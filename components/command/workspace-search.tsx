import { useRef, useState } from "react";
import { ArrowRight, ClipboardList, MapPin, Search, TriangleAlert, X } from "lucide-react";
import type { Operations } from "@/components/command/data";
import { label } from "@/components/command/ui";

type SearchProps = {
  data?: Operations;
  onZone: (id: string) => void;
  onTask: (id: string) => void;
  onIncident: (id: string) => void;
};

export function WorkspaceSearch({ data, onZone, onTask, onIncident }: SearchProps) {
  const input = useRef<HTMLInputElement>(null);
  const [term, setTerm] = useState("");
  const [show, setShow] = useState(false);
  const [index, highlight] = useState(0);
  const q = term.trim().toLowerCase();
  const items =
    show && data
      ? [
          ...data.zones.map((z) => ({
            id: z.id,
            title: z.name,
            kind: "Zone",
            open: onZone,
            Icon: MapPin,
            more: data.places
              .filter((p) => p.zone_id === z.id)
              .map((p) => p.name)
              .join(" "),
          })),
          ...data.incidents.map((i) => ({
            id: i.id,
            title: i.title,
            kind: "Incident · " + label(i.status),
            open: onIncident,
            Icon: TriangleAlert,
            more: i.category,
          })),
          ...data.tasks.map((t) => ({
            id: t.id,
            title: t.title,
            kind: "Task · " + label(t.status),
            open: onTask,
            Icon: ClipboardList,
            more: "",
          })),
        ].filter((item) =>
          (item.title + " " + item.kind + " " + item.more).toLowerCase().includes(q),
        )
      : [];
  function choose(i: number) {
    const item = items[i];
    if (!item) return;
    setShow(false);
    highlight(0);
    setTerm("");
    item.open(item.id);
  }
  return (
    <form
      role="search"
      className="ops-find"
      onSubmit={(e) => {
        e.preventDefault();
        if (show && items.length) choose(index);
        else {
          setShow(true);
          input.current?.focus();
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setShow(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setShow(false);
          input.current?.focus();
        }
      }}
    >
      <Search size={21} />
      <input
        ref={input}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-expanded={show}
        aria-controls="ops-matches"
        aria-autocomplete="list"
        aria-activedescendant={show && items[index] ? "ops-hit-" + index : undefined}
        aria-label="Search zones, incidents or tasks"
        placeholder="Search zones, incidents or tasks..."
        value={term}
        onChange={(e) => {
          setTerm(e.target.value);
          highlight(0);
          setShow(true);
        }}
        onKeyDown={(e) => {
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !show) {
            e.preventDefault();
            highlight(0);
            setShow(true);
            return;
          }
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && items.length) {
            e.preventDefault();
            const next = show
              ? (index + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length
              : 0;
            setShow(true);
            highlight(next);
            requestAnimationFrame(() =>
              document.getElementById("ops-hit-" + next)?.scrollIntoView({ block: "nearest" }),
            );
          }
        }}
      />
      {!!term && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setTerm("");
            highlight(0);
            setShow(false);
            input.current?.focus();
          }}
        >
          <X size={16} />
        </button>
      )}
      <button className="ops-search-btn" aria-label="Search" type="submit">
        <span>Search</span>
        <ArrowRight size={19} />
      </button>
      <div
        className="ops-results"
        id="ops-matches"
        role="listbox"
        aria-label="Search results"
        hidden={!show}
        onMouseDown={(e) => e.preventDefault()}
      >
        {show && !items.length && (
          <div role="option" aria-disabled="true" aria-selected="false">
            {!data ? "Loading operations…" : "No matches. Try a place name or a task title."}
          </div>
        )}
        {show &&
          items.map(({ id, title, kind, Icon }, i) => (
            <div
              key={kind + id}
              role="option"
              id={"ops-hit-" + i}
              aria-selected={index === i}
              onMouseEnter={() => highlight(i)}
              onClick={() => choose(i)}
            >
              <Icon size={18} />
              <span>
                <small>{kind}</small>
                {title}
              </span>
              <ArrowRight size={16} />
            </div>
          ))}
      </div>
    </form>
  );
}
