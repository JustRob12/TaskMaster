"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { addDaysISO, formatShortDate, todayISO } from "@/lib/tasks";

/* Weeks run Monday → Sunday, matching the rest of the Reports page. */

function toISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function fromISO(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Monday (YYYY-MM-DD) of the week containing the given date. */
export function mondayOf(iso: string) {
  const d = fromISO(iso);
  const offset = (d.getDay() + 6) % 7;
  return toISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset));
}

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

interface WeekPickerProps {
  /** Monday of the selected week. */
  weekStart: string;
  /** Whether the "selected week" period is the active report period. */
  active: boolean;
  onChange: (monday: string) => void;
}

export function WeekPicker({ weekStart, active, onChange }: WeekPickerProps) {
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => {
    const d = fromISO(weekStart);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [hoverWeek, setHoverWeek] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    if (!open) {
      const d = fromISO(weekStart);
      setViewMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    }
    setOpen((o) => !o);
  }

  function pick(monday: string) {
    onChange(monday);
    setOpen(false);
  }

  // Six Monday-first rows covering the visible month.
  const firstMonday = mondayOf(toISO(viewMonth));
  const weeks: string[][] = Array.from({ length: 6 }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDaysISO(firstMonday, w * 7 + d))
  );
  const today = todayISO();
  const thisMonday = mondayOf(today);
  const weekEnd = addDaysISO(weekStart, 6);
  const label = active ? `${formatShortDate(weekStart)} – ${formatShortDate(weekEnd)}` : "Pick a week";

  return (
    <div ref={rootRef} className="relative inline-flex items-center">
      <div
        className={`inline-flex h-9 items-center rounded-lg border bg-[var(--tm-surface)] shadow-xs ${
          active ? "border-[var(--tm-bfdbfe)]" : "border-[var(--tm-e2e8f0)]"
        }`}
      >
        {active && (
          <button
            type="button"
            onClick={() => onChange(addDaysISO(weekStart, -7))}
            aria-label="Previous week"
            className="flex h-full items-center rounded-l-lg px-1.5 text-[var(--tm-64748b)] hover:bg-[var(--tm-f8fafc)] hover:text-[var(--tm-0f172a)]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={toggle}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={`flex h-full items-center gap-1.5 px-2.5 text-xs font-medium whitespace-nowrap ${
            active ? "text-[var(--tm-2563eb)]" : "text-[var(--tm-64748b)] hover:text-[var(--tm-0f172a)]"
          }`}
        >
          <CalendarDays className="h-3.5 w-3.5" />
          {label}
        </button>
        {active && (
          <button
            type="button"
            onClick={() => onChange(addDaysISO(weekStart, 7))}
            aria-label="Next week"
            className="flex h-full items-center rounded-r-lg px-1.5 text-[var(--tm-64748b)] hover:bg-[var(--tm-f8fafc)] hover:text-[var(--tm-0f172a)]"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="Choose a week"
          className="absolute top-full right-0 z-50 mt-2 w-72 rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-3 shadow-lg"
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))}
              aria-label="Previous month"
              className="rounded-md p-1 text-[var(--tm-64748b)] hover:bg-[var(--tm-f1f5f9)] hover:text-[var(--tm-0f172a)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold text-[var(--tm-0f172a)]">
              {viewMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </span>
            <button
              type="button"
              onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))}
              aria-label="Next month"
              className="rounded-md p-1 text-[var(--tm-64748b)] hover:bg-[var(--tm-f1f5f9)] hover:text-[var(--tm-0f172a)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 text-center text-[10px] font-semibold tracking-wide text-[var(--tm-94a3b8)] uppercase">
            {WEEKDAYS.map((d) => (
              <span key={d} className="py-1">{d}</span>
            ))}
          </div>

          <div className="space-y-0.5" onMouseLeave={() => setHoverWeek(null)}>
            {weeks.map((days) => {
              const monday = days[0];
              const selected = active && monday === weekStart;
              const hovered = hoverWeek === monday;
              return (
                <button
                  key={monday}
                  type="button"
                  onClick={() => pick(monday)}
                  onMouseEnter={() => setHoverWeek(monday)}
                  aria-label={`Week of ${formatShortDate(monday)}`}
                  aria-pressed={selected}
                  className={`grid w-full grid-cols-7 rounded-lg text-center text-xs transition-colors ${
                    selected ? "bg-[var(--tm-2563eb)] text-white" : hovered ? "bg-[var(--tm-eff6ff)]" : ""
                  }`}
                >
                  {days.map((day) => {
                    const inMonth = fromISO(day).getMonth() === viewMonth.getMonth();
                    const isToday = day === today;
                    return (
                      <span
                        key={day}
                        className={`py-1.5 tabular-nums ${
                          selected ? "" : inMonth ? "text-[var(--tm-0f172a)]" : "text-[var(--tm-cbd5e1)]"
                        } ${isToday ? "font-bold underline underline-offset-2" : ""}`}
                      >
                        {fromISO(day).getDate()}
                      </span>
                    );
                  })}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex justify-end border-t border-[var(--tm-f1f5f9)] pt-2">
            <button
              type="button"
              onClick={() => pick(thisMonday)}
              className="rounded-md px-2 py-1 text-xs font-medium text-[var(--tm-2563eb)] hover:bg-[var(--tm-eff6ff)]"
            >
              This week
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
