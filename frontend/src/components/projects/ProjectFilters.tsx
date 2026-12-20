import { useEffect, useRef } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { tr } from "@/i18n";

export interface FilterCategory {
  _id?: string;
  value: string;
  label: string;
  count: number;
}

interface ProjectFiltersProps {
  categories: FilterCategory[];
  sticky?: boolean;
  selected: string;
  onSelect: (value: string) => void;
}

export default function ProjectFilters({
  categories,
  sticky,
  selected,
  onSelect,
}: ProjectFiltersProps) {
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = rail.current;
    const active = row?.querySelector<HTMLButtonElement>(
      '[aria-pressed="true"]',
    );
    if (!row || !active) return;
    const bounds = row.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.left < bounds.left || item.right > bounds.right) {
      row.scrollBy({
        left: item.left - bounds.left + (item.width - bounds.width) / 2,
      });
    }
  }, [selected]);

  if (!categories.length) return null;

  return (
    <div
      className={`mx-auto mb-6 flex w-full max-w-full sm:w-fit items-center gap-1 rounded-2xl border border-teal-900/10 bg-white p-1.5 shadow-[0_6px_24px_rgba(0,75,75,0.10)] sm:mb-8 ${sticky ? "sticky top-3 z-30" : ""}`}
    >
      <label className="relative flex min-h-10 w-full items-center justify-between gap-3 rounded-xl bg-teal-50 px-3 text-sm font-semibold text-teal-800 sm:size-10 sm:shrink-0 sm:justify-center sm:px-0 focus-within:ring-2 focus-within:ring-teal-600 lg:hidden">
        <SlidersHorizontal size={18} aria-hidden />
        <span className="flex-1 text-start sm:hidden">
          {categories.find((cat) => cat.value === selected)?.label}
        </span>
        <ChevronDown size={18} aria-hidden className="sm:hidden" />
        <select
          aria-label={tr("تصنيف ومجال")}
          className="absolute inset-0 w-full cursor-pointer opacity-0"
          value={selected}
          onChange={(event) => onSelect(event.target.value)}
        >
          {categories.map((cat) => (
            <option key={cat.value} value={cat.value}>
              {cat.label}
              {cat.count ? ` (${cat.count})` : ""}
            </option>
          ))}
        </select>
      </label>
      <div
        ref={rail}
        role="group"
        aria-label={tr("تصنيف ومجال")}
        className="hidden min-w-0 gap-1 overflow-x-auto sm:flex overscroll-x-contain [scrollbar-width:thin]"
      >
        {categories.map((cat) => (
          <button
            key={cat.value}
            type="button"
            aria-pressed={selected === cat.value}
            onClick={() => onSelect(cat.value)}
            className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-teal-50 hover:text-teal-900 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-400 aria-pressed:bg-[var(--smart-primary-dark)] aria-pressed:text-white"
          >
            {cat.label}
            {cat.count > 0 && cat.value !== "all" && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-xs tabular-nums ${selected === cat.value ? "bg-white/15" : "bg-slate-100"}`}
              >
                {cat.count}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
