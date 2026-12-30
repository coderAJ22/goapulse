"use client";
import { Search, ArrowRight } from "lucide-react";
export function CoastSearch({
  value,
  onChange,
  onSearch,
}: {
  value?: string;
  onChange?: (q: string) => void;
  onSearch?: () => void;
}) {
  return (
    <form
      className="pp-search"
      role="search"
      action="/explore"
      onSubmit={
        onSearch
          ? (e) => {
              e.preventDefault();
              onSearch();
            }
          : undefined
      }
    >
      <Search size={21} />
      <input
        type="search"
        aria-label="Search Goa"
        name="q"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder="Search Goa…"
      />
      <button type="submit">
        Search <ArrowRight size={19} />
      </button>
    </form>
  );
}
