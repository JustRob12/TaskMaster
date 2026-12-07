"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  ACTIVE_COMPANY_STORAGE_KEY,
  type Company,
} from "@/lib/companies";
import {
  getOptionBadgeClasses,
  getOptionDotClass,
  isFinishedStatus,
  sortStatuses,
  type TaskItem,
  type TaskOption,
} from "@/lib/tasks";
import {
  fetchCompanyData,
  getCachedCompanies,
  getCachedCompanyData,
  resolveActiveCompanyId,
  type CompanyData,
} from "@/lib/companyDataCache";
import { AddCompanyModal } from "./AddCompanyModal";
import { DashboardShell } from "./DashboardShell";

type CalendarViewMode = "day" | "week" | "month";

interface CalendarClientProps {
  initialCompanies: Company[];
  userName?: string | null;
  userEmail?: string | null;
}

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function startOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - d.getDay());
  return d;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** Calendar page displaying all briefs (every status) by End Date in Day, Week, and Month views. */
export function CalendarClient({
  initialCompanies,
  userName,
  userEmail,
}: CalendarClientProps) {
  const router = useRouter();
  // Instant render from the in-browser cache when switching pages (empty on a hard reload).
  const [snapshot] = useState(() => {
    const id = resolveActiveCompanyId(initialCompanies, ACTIVE_COMPANY_STORAGE_KEY);
    const data = getCachedCompanyData(id);
    return data ? { id, data } : null;
  });
  const [companies, setCompanies] = useState<Company[]>(
    () => (snapshot ? getCachedCompanies() : null) ?? initialCompanies
  );
  const [activeCompanyId, setActiveCompanyId] = useState<string>(
    snapshot?.id ?? initialCompanies[0]?.id ?? ""
  );
  const [addModalOpen, setAddModalOpen] = useState(false);

  const [tasks, setTasks] = useState<TaskItem[]>(snapshot?.data.tasks ?? []);
  const [briefSources, setBriefSources] = useState<TaskOption[]>(snapshot?.data.briefSources ?? []);
  const [taskTypes, setTaskTypes] = useState<TaskOption[]>(snapshot?.data.taskTypes ?? []);
  const [taskStatuses, setTaskStatuses] = useState<TaskOption[]>(snapshot?.data.taskStatuses ?? []);
  const [loading, setLoading] = useState(!snapshot);

  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  // Statuses the user has hidden; empty = show every status
  const [hiddenStatuses, setHiddenStatuses] = useState<Set<string>>(() => new Set());

  const applyCompanyData = useCallback((data: CompanyData) => {
    setBriefSources(data.briefSources);
    setTaskTypes(data.taskTypes);
    setTaskStatuses(data.taskStatuses);
    setTasks(data.tasks);
  }, []);

  const loadCalendarData = useCallback(
    async (companyId: string) => {
      try {
        const { data, companies: latest } = await fetchCompanyData(companyId);

        if (latest) {
          if (latest.length === 0) {
            localStorage.removeItem(ACTIVE_COMPANY_STORAGE_KEY);
            router.push("/setup-company");
            return;
          }
          setCompanies(latest);
          if (!latest.some((c) => c.id === companyId)) {
            const fallbackId = latest[0].id;
            setActiveCompanyId(fallbackId);
            localStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, fallbackId);
            return;
          }
        }

        setActiveCompanyId(companyId);
        if (data) applyCompanyData(data);
      } finally {
        setLoading(false);
      }
    },
    [router, applyCompanyData]
  );

  useEffect(() => {
    if (initialCompanies.length === 0) {
      localStorage.removeItem(ACTIVE_COMPANY_STORAGE_KEY);
      router.push("/setup-company");
      return;
    }

    const storedId = localStorage.getItem(ACTIVE_COMPANY_STORAGE_KEY);
    const matching = initialCompanies.find((c) => c.id === storedId);
    const resolvedId = matching ? matching.id : initialCompanies[0].id;

    localStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, resolvedId);
    void loadCalendarData(resolvedId);
  }, [initialCompanies, loadCalendarData, router]);

  const activeCompany = useMemo(
    () => companies.find((c) => c.id === activeCompanyId) ?? companies[0],
    [companies, activeCompanyId]
  );

  const sourceMap = useMemo(
    () => new Map(briefSources.map((s) => [s.id, s])),
    [briefSources]
  );
  const typeMap = useMemo(
    () => new Map(taskTypes.map((t) => [t.id, t])),
    [taskTypes]
  );
  const statusMap = useMemo(
    () => new Map(taskStatuses.map((s) => [s.id, s])),
    [taskStatuses]
  );

  const orderedStatuses = useMemo(() => sortStatuses(taskStatuses), [taskStatuses]);

  const statusKey = useCallback(
    (task: TaskItem) => (task.status_id && statusMap.has(task.status_id) ? task.status_id : "__none__"),
    [statusMap]
  );

  // Every task with a date, any status. Placed on End Date, or Start Date when there is no End Date.
  const visibleTasks = useMemo(
    () =>
      tasks.filter(
        (task) => (task.end_date || task.start_date) && !hiddenStatuses.has(statusKey(task))
      ),
    [tasks, hiddenStatuses, statusKey]
  );

  const undatedCount = useMemo(
    () => tasks.filter((t) => !t.end_date && !t.start_date).length,
    [tasks]
  );

  const statusCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of tasks) {
      if (!t.end_date && !t.start_date) continue;
      const k = statusKey(t);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return counts;
  }, [tasks, statusKey]);

  function toggleStatus(key: string) {
    setHiddenStatuses((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const tasksByDate = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    for (const task of visibleTasks) {
      const key = task.end_date ?? task.start_date;
      if (!key) continue;
      const list = map.get(key) ?? [];
      list.push(task);
      map.set(key, list);
    }
    // Open work first, then by status order
    for (const list of map.values()) {
      list.sort((a, b) => {
        const da = isFinishedStatus(a.status_id ? statusMap.get(a.status_id) : null) ? 1 : 0;
        const db = isFinishedStatus(b.status_id ? statusMap.get(b.status_id) : null) ? 1 : 0;
        if (da !== db) return da - db;
        const pa = a.status_id ? statusMap.get(a.status_id)?.position ?? 999 : 1000;
        const pb = b.status_id ? statusMap.get(b.status_id)?.position ?? 999 : 1000;
        return pa - pb;
      });
    }
    return map;
  }, [visibleTasks, statusMap]);

  function handleSelectCompany(companyId: string) {
    if (companyId === activeCompanyId) return;
    const cached = getCachedCompanyData(companyId);
    if (cached) {
      applyCompanyData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setActiveCompanyId(companyId);
    localStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, companyId);
    void loadCalendarData(companyId);
  }

  function handleCompanyAdded(newCompany: Company) {
    setCompanies((prev) => [...prev, newCompany]);
    setActiveCompanyId(newCompany.id);
    localStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, newCompany.id);
    setTasks([]);
    setLoading(false);
  }

  function navigatePeriod(direction: -1 | 1) {
    setCursorDate((prev) => {
      const next = new Date(prev);
      if (viewMode === "day") {
        next.setDate(next.getDate() + direction);
      } else if (viewMode === "week") {
        next.setDate(next.getDate() + direction * 7);
      } else {
        next.setMonth(next.getMonth() + direction);
      }
      return next;
    });
  }

  const periodTitle = useMemo(() => {
    if (viewMode === "day") {
      return cursorDate.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      });
    }
    if (viewMode === "week") {
      const start = startOfWeek(cursorDate);
      const end = addDays(start, 6);
      const startLabel = start.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      const endLabel = end.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      return `${startLabel} – ${endLabel}`;
    }
    return cursorDate.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }, [cursorDate, viewMode]);

  const monthDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const gridStart = startOfWeek(firstOfMonth);
    return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursorDate);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [cursorDate]);

  const todayKey = toDateKey(new Date());

  if (!activeCompany) return null;

  return (
    <>
      <DashboardShell
        title={`Calendar · ${activeCompany.name}`}
        userName={userName}
        userEmail={userEmail}
        companies={companies}
        activeCompany={activeCompany}
        onSelectCompany={handleSelectCompany}
        onOpenAddModal={() => setAddModalOpen(true)}
      >
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--tm-0f172a)]">
                Briefs Calendar
              </h2>
              <p className="mt-1 text-sm text-[var(--tm-64748b)]">
                All deliverables, every status, plotted by End Date (or Start Date when no End Date) for{" "}
                <span className="font-medium text-[var(--tm-0f172a)]">
                  {activeCompany.name}
                </span>
                .
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hiddenStatuses.size > 0 && (
                <button
                  type="button"
                  onClick={() => setHiddenStatuses(new Set())}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--tm-dbeafe)] bg-[var(--tm-eff6ff)] px-3 py-1.5 text-xs font-medium text-[var(--tm-2563eb)]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Show all statuses
                </button>
              )}
            </div>
          </div>

          {/* Status legend (click to hide/show a status) */}
          <div className="flex flex-wrap items-center gap-2" aria-label="Statuses shown">
            <span className="text-xs font-medium text-[var(--tm-64748b)]">Statuses:</span>
            {[
              ...(statusCounts.has("__none__")
                ? [{ id: "__none__", name: "No Status", color: "slate" }]
                : []),
              ...orderedStatuses.map((st) => ({ id: st.id, name: st.name, color: st.color })),
            ].map((st) => {
              const hidden = hiddenStatuses.has(st.id);
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => toggleStatus(st.id)}
                  aria-pressed={!hidden}
                  title={hidden ? `Show ${st.name}` : `Hide ${st.name}`}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-opacity ${
                    hidden
                      ? "border-dashed border-[var(--tm-cbd5e1)] bg-[var(--tm-surface)] text-[var(--tm-94a3b8)] line-through opacity-70"
                      : getOptionBadgeClasses(st.color)
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${hidden ? "bg-slate-300" : getOptionDotClass(st.color)}`} />
                  {st.name}
                  <span className="tabular-nums opacity-70">{statusCounts.get(st.id) ?? 0}</span>
                </button>
              );
            })}
            {undatedCount > 0 && (
              <span className="text-xs text-[var(--tm-94a3b8)]">
                · {undatedCount} task{undatedCount === 1 ? "" : "s"} without dates not shown
              </span>
            )}
          </div>

          {/* Calendar Controls */}
          <div className="rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-4 shadow-xs sm:p-5">
            <div className="mb-5 flex flex-col gap-3 border-b border-[var(--tm-e2e8f0)] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigatePeriod(-1)}
                  aria-label="Previous"
                  className="rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-1.5 text-[var(--tm-64748b)] hover:bg-[var(--tm-f8fafc)] hover:text-[var(--tm-0f172a)]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCursorDate(new Date())}
                  className="rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-3 py-1.5 text-xs font-medium text-[var(--tm-0f172a)] hover:bg-[var(--tm-f8fafc)]"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => navigatePeriod(1)}
                  aria-label="Next"
                  className="rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-1.5 text-[var(--tm-64748b)] hover:bg-[var(--tm-f8fafc)] hover:text-[var(--tm-0f172a)]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <h3 className="ml-2 text-base font-semibold text-[var(--tm-0f172a)]">
                  {periodTitle}
                </h3>
              </div>

              {/* Day / Week / Month View Switcher */}
              <div
                role="tablist"
                aria-label="Calendar view"
                className="inline-flex rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] p-1"
              >
                {(
                  [
                    { id: "day", label: "Day" },
                    { id: "week", label: "Week" },
                    { id: "month", label: "Month" },
                  ] as const
                ).map((mode) => {
                  const active = viewMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setViewMode(mode.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "bg-[var(--tm-surface)] text-[var(--tm-2563eb)] shadow-xs ring-1 ring-[var(--tm-dbeafe)]"
                          : "text-[var(--tm-64748b)] hover:text-[var(--tm-0f172a)]"
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: 14 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-24 animate-pulse rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)]"
                  />
                ))}
              </div>
            ) : viewMode === "month" ? (
              <div>
                <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-[var(--tm-64748b)]">
                  {WEEKDAYS.map((day) => (
                    <div key={day} className="py-1">
                      {day}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {monthDays.map((day) => {
                    const key = toDateKey(day);
                    const isCurrentMonth =
                      day.getMonth() === cursorDate.getMonth();
                    const isToday = key === todayKey;
                    const dayTasks = tasksByDate.get(key) ?? [];

                    return (
                      <div
                        key={key}
                        onClick={() => {
                          setCursorDate(day);
                          setViewMode("day");
                        }}
                        className={`min-h-[84px] cursor-pointer rounded-lg border p-1.5 transition-colors sm:min-h-[104px] sm:p-2 ${
                          isToday
                            ? "border-[var(--tm-2563eb)] bg-[var(--tm-eff6ff)]/40"
                            : isCurrentMonth
                              ? "border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] hover:bg-[var(--tm-f8fafc)]"
                              : "border-[var(--tm-e2e8f0)]/60 bg-[var(--tm-f8fafc)]/60 text-[var(--tm-64748b)]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                              isToday
                                ? "bg-[var(--tm-2563eb)] text-white"
                                : isCurrentMonth
                                  ? "text-[var(--tm-0f172a)]"
                                  : "text-[var(--tm-64748b)]"
                            }`}
                          >
                            {day.getDate()}
                          </span>
                          {dayTasks.length > 0 && (
                            <span className="text-[10px] font-medium text-[var(--tm-2563eb)] sm:hidden">
                              {dayTasks.length}
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 hidden space-y-1 sm:block">
                          {dayTasks.slice(0, 3).map((task) => {
                            const status = task.status_id
                              ? statusMap.get(task.status_id)
                              : null;
                            return (
                              <div
                                key={task.id}
                                className={`truncate rounded px-1.5 py-0.5 text-[11px] font-medium border ${getOptionBadgeClasses(
                                  status?.color ?? "slate"
                                )}`}
                                title={task.deliverable_name}
                              >
                                {task.deliverable_name}
                              </div>
                            );
                          })}
                          {dayTasks.length > 3 && (
                            <p className="px-1 text-[10px] font-medium text-[var(--tm-64748b)]">
                              +{dayTasks.length - 3} more
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : viewMode === "week" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
                {weekDays.map((day) => {
                  const key = toDateKey(day);
                  const isToday = key === todayKey;
                  const dayTasks = tasksByDate.get(key) ?? [];

                  return (
                    <div
                      key={key}
                      className={`flex min-h-[160px] flex-col rounded-xl border p-3 ${
                        isToday
                          ? "border-[var(--tm-2563eb)] bg-[var(--tm-eff6ff)]/35"
                          : "border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)]/50"
                      }`}
                    >
                      <div className="mb-2.5 flex items-center justify-between border-b border-[var(--tm-e2e8f0)] pb-2">
                        <span className="text-xs font-medium text-[var(--tm-64748b)]">
                          {day.toLocaleDateString("en-US", { weekday: "short" })}
                        </span>
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                            isToday
                              ? "bg-[var(--tm-2563eb)] text-white"
                              : "text-[var(--tm-0f172a)]"
                          }`}
                        >
                          {day.getDate()}
                        </span>
                      </div>

                      <div className="flex-1 space-y-2">
                        {dayTasks.length === 0 ? (
                          <p className="text-xs text-[var(--tm-64748b)]/70">
                            No briefs
                          </p>
                        ) : (
                          dayTasks.map((task) => {
                            const source = task.brief_source_id
                              ? sourceMap.get(task.brief_source_id)
                              : null;
                            const status = task.status_id
                              ? statusMap.get(task.status_id)
                              : null;
                            return (
                              <div
                                key={task.id}
                                className="rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-2 shadow-xs"
                              >
                                <p className="truncate text-xs font-semibold text-[var(--tm-0f172a)]">
                                  {task.deliverable_name}
                                </p>
                                <div className="mt-1.5 flex flex-wrap gap-1">
                                  {source && (
                                    <span
                                      className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${getOptionBadgeClasses(
                                        source.color
                                      )}`}
                                    >
                                      {source.name}
                                    </span>
                                  )}
                                  {status && (
                                    <span
                                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${getOptionBadgeClasses(
                                        status.color
                                      )}`}
                                    >
                                      <span
                                        className={`h-1.5 w-1.5 rounded-full ${getOptionDotClass(
                                          status.color
                                        )}`}
                                      />
                                      {status.name}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Day View */
              <div className="space-y-3">
                {(() => {
                  const key = toDateKey(cursorDate);
                  const dayTasks = tasksByDate.get(key) ?? [];

                  if (dayTasks.length === 0) {
                    return (
                      <div className="rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] px-6 py-12 text-center">
                        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--tm-eff6ff)] text-[var(--tm-2563eb)]">
                          <CalendarIcon className="h-5 w-5" />
                        </div>
                        <p className="mt-3 text-sm font-medium text-[var(--tm-0f172a)]">
                          No briefs on this date
                        </p>
                        <p className="mt-1 text-xs text-[var(--tm-64748b)]">
                          Briefs with an End Date (or Start Date) on{" "}
                          {cursorDate.toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}{" "}
                          will appear here.
                        </p>
                      </div>
                    );
                  }

                  return dayTasks.map((task) => {
                    const source = task.brief_source_id
                      ? sourceMap.get(task.brief_source_id)
                      : null;
                    const type = task.type_id
                      ? typeMap.get(task.type_id)
                      : null;
                    const status = task.status_id
                      ? statusMap.get(task.status_id)
                      : null;

                    return (
                      <div
                        key={task.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-4 shadow-xs sm:flex-row sm:items-center"
                      >
                        <div>
                          <h4 className="text-sm font-semibold text-[var(--tm-0f172a)]">
                            {task.deliverable_name}
                          </h4>
                          <p className="mt-1 text-xs text-[var(--tm-64748b)]">
                            {task.start_date
                              ? `Start: ${task.start_date} · `
                              : ""}
                            {task.end_date ? `End: ${task.end_date}` : "No End Date"}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {source && (
                            <span
                              className={`rounded-md border px-2 py-0.5 text-xs font-medium ${getOptionBadgeClasses(
                                source.color
                              )}`}
                            >
                              {source.name}
                            </span>
                          )}
                          {type && (
                            <span
                              className={`rounded-md border px-2 py-0.5 text-xs font-medium ${getOptionBadgeClasses(
                                type.color
                              )}`}
                            >
                              {type.name}
                            </span>
                          )}
                          {status && (
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${getOptionBadgeClasses(
                                status.color
                              )}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${getOptionDotClass(
                                  status.color
                                )}`}
                              />
                              {status.name}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            )}
          </div>
        </div>
      </DashboardShell>

      {addModalOpen && (
        <AddCompanyModal
          isOpen={addModalOpen}
          onClose={() => setAddModalOpen(false)}
          onCompanyAdded={handleCompanyAdded}
        />
      )}
    </>
  );
}
