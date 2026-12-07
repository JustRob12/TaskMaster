"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarClock, Check, ChevronDown, Flag, X } from "lucide-react";
import {
  formatShortDate,
  getDueState,
  getOptionBadgeClasses,
  getOptionDotClass,
  getPriorityMeta,
  PRIORITIES,
  type TaskItem,
  type TaskOption,
  type TaskPriority,
} from "@/lib/tasks";

/** Colored pill for a Brief Source / Type / Status option. */
export function OptionBadge({
  option,
  showDot = false,
  size = "sm",
}: {
  option: TaskOption | null | undefined;
  showDot?: boolean;
  size?: "xs" | "sm";
}) {
  if (!option) return null;
  const pad = size === "xs" ? "px-1.5 py-px text-[11px]" : "px-2 py-0.5 text-xs";
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-md border font-medium ${pad} ${getOptionBadgeClasses(
        option.color
      )}`}
    >
      {showDot && (
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${getOptionDotClass(
            option.color
          )}`}
        />
      )}
      <span className="truncate">{option.name}</span>
    </span>
  );
}

/** Small flag + label for priority. */
export function PriorityFlag({
  priority,
  showLabel = true,
}: {
  priority: TaskPriority | null;
  showLabel?: boolean;
}) {
  const meta = getPriorityMeta(priority);
  if (!meta) return null;
  return (
    <span
      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--tm-334155)]"
      title={`${meta.label} priority`}
    >
      <Flag className={`h-3.5 w-3.5 ${meta.flagClass}`} fill="currentColor" />
      {showLabel && <span>{meta.label}</span>}
    </span>
  );
}

/** Start → End range chip, red when overdue, amber when due soon. */
export function DueDateChip({
  task,
  isDone,
}: {
  task: TaskItem;
  isDone: boolean;
}) {
  if (!task.start_date && !task.end_date) return null;
  const state = getDueState(task, isDone);
  const tone =
    state === "overdue"
      ? "text-red-600 bg-red-50 border-red-200"
      : state === "today" || state === "soon"
        ? "text-amber-700 bg-amber-50 border-amber-200"
        : isDone
          ? "text-emerald-700 bg-emerald-50 border-emerald-200"
          : "text-[var(--tm-475569)] bg-[var(--tm-surface)] border-[var(--tm-e2e8f0)]";

  const label =
    task.start_date && task.end_date
      ? `${formatShortDate(task.start_date)} – ${formatShortDate(task.end_date)}`
      : task.end_date
        ? `End ${formatShortDate(task.end_date)}`
        : `Start ${formatShortDate(task.start_date)}`;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-px text-[11px] font-medium ${tone}`}
      title={
        state === "overdue"
          ? "Past end date"
          : state === "today"
            ? "Ends today"
            : state === "soon"
              ? "Ends within 3 days"
              : undefined
      }
    >
      <CalendarClock className="h-3 w-3" />
      {label}
      {state === "overdue" && <span className="font-semibold">· Overdue</span>}
      {state === "today" && <span className="font-semibold">· Today</span>}
    </span>
  );
}

/** Fixed-option dropdown for task priority. */
export function PrioritySelect({
  value,
  onChange,
  compact = false,
}: {
  value: TaskPriority | null;
  onChange: (value: TaskPriority | null) => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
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

  const meta = getPriorityMeta(value);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={`group flex w-full items-center justify-between gap-1.5 rounded-md text-left transition-colors hover:bg-slate-100/80 ${
          compact ? "px-1 py-0.5" : "px-1.5 py-1"
        }`}
      >
        {meta ? (
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${meta.badgeClass}`}
          >
            <Flag className={`h-3 w-3 ${meta.flagClass}`} fill="currentColor" />
            {meta.label}
          </span>
        ) : (
          <span className="text-xs text-[var(--tm-64748b)] group-hover:text-[var(--tm-0f172a)]">
            Empty
          </span>
        )}
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--tm-64748b)] opacity-0 transition-opacity group-hover:opacity-100" />
      </button>

      {open && (
        <div className="absolute left-0 z-50 mt-1 w-44 rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-1.5 shadow-lg">
          {PRIORITIES.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => {
                onChange(p.value);
                setOpen(false);
              }}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-[var(--tm-0f172a)] hover:bg-[var(--tm-f8fafc)]"
            >
              <span className="inline-flex items-center gap-2">
                <Flag className={`h-3.5 w-3.5 ${p.flagClass}`} fill="currentColor" />
                {p.label}
              </span>
              {value === p.value && <Check className="h-3.5 w-3.5 text-[var(--tm-2563eb)]" />}
            </button>
          ))}
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
              className="mt-1 flex w-full items-center gap-1.5 rounded-lg border-t border-[var(--tm-e2e8f0)] px-2 pt-2 pb-1.5 text-left text-xs text-[var(--tm-64748b)] hover:text-[var(--tm-0f172a)]"
            >
              <X className="h-3.5 w-3.5" />
              Clear priority
            </button>
          )}
        </div>
      )}
    </div>
  );
}
