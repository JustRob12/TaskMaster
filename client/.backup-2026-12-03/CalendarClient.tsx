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
  COMPANY_SELECT_FIELDS,
  type Company,
} from "@/lib/companies";
import {
  getOptionBadgeClasses,
  getOptionDotClass,
  isFinishedStatusName,
  OPTION_SELECT_FIELDS,
  TASK_SELECT_FIELDS,
  type TaskItem,
  type TaskOption,
} from "@/lib/tasks";
import { createClient } from "@/lib/supabase/client";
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

/** Calendar page displaying finished briefs by End Date in Day, Week, and Month views. */
export function CalendarClient({
  initialCompanies,
  userName,
  userEmail,
}: CalendarClientProps) {
  const router = useRouter();
  const [companies, setCompanies] = useState<Company[]>(initialCompanies);
  const [activeCompanyId, setActiveCompanyId] = useState<string>(
    initialCompanies[0]?.id ?? ""
  );
  const [addModalOpen, setAddModalOpen] = useState(false);

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [briefSources, setBriefSources] = useState<TaskOption[]>([]);
  const [taskTypes, setTaskTypes] = useState<TaskOption[]>([]);
  const [taskStatuses, setTaskStatuses] = useState<TaskOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [finishedOnly, setFinishedOnly] = useState(true);

  const loadCalendarData = useCallback(
    async (companyId: string) => {
      try {
        const supabase = createClient();
        const [companiesRes, sourcesRes, typesRes, statusesRes, tasksRes] =
          await Promise.all([
            supabase
              .from("companies")
              .select(COMPANY_SELECT_FIELDS)
              .order("created_at", { ascending: true }),
            supabase
              .from("brief_sources")
              .select(OPTION_SELECT_FIELDS)
              .eq("company_id", companyId),
            supabase
              .from("task_types")
              .select(OPTION_SELECT_FIELDS)
              .eq("company_id", companyId),
            supabase
              .from("task_statuses")
              .select(OPTION_SELECT_FIELDS)
              .eq("company_id", companyId),
            supabase
              .from("tasks")
              .select(TASK_SELECT_FIELDS)
              .eq("company_id", companyId)
              .not("end_date", "is", null),
          ]);

        if (!companiesRes.error && companiesRes.data) {
          const typed = companiesRes.data as Company[];
          if (typed.length === 0) {
            localStorage.removeItem(ACTIVE_COMPANY_STORAGE_KEY);
            router.push("/setup-company");
            return;
          }
          setCompanies(typed);
          if (!typed.some((c) => c.id === companyId)) {
            const fallbackId = typed[0].id;
            setActiveCompanyId(fallbackId);
            localStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, fallbackId);
            return;
          }
        }

        if (!sourcesRes.error) {
          setBriefSources((sourcesRes.data ?? []) as TaskOption[]);
        }
        if (!typesRes.error) {
          setTaskTypes((typesRes.data ?? []) as TaskOption[]);
        }
        if (!statusesRes.error) {
          setTaskStatuses((statusesRes.data ?? []) as TaskOption[]);
        }
        if (!tasksRes.error) {
          setTasks((tasksRes.data ?? []) as TaskItem[]);
        }
      } finally {
        setLoading(false);
      }
    },
    [router]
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

  const visibleTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (!task.end_date) return false;
      if (!finishedOnly) return true;
      const status = task.status_id ? statusMap.get(task.status_id) : null;
      return isFinishedStatusName(status?.name);
    });
  }, [tasks, finishedOnly, statusMap]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    for (const task of visibleTasks) {
      if (!task.end_date) continue;
      const list = map.get(task.end_date) ?? [];
      list.push(task);
      map.set(task.end_date, list);
    }
    return map;
  }, [visibleTasks]);

  function handleSelectCompany(companyId: string) {
    if (companyId === activeCompanyId) return;
    setLoading(true);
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
              <h2 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
                Finished Briefs Calendar
              </h2>
              <p className="mt-1 text-sm text-[#64748B]">
                Completed deliverables plotted by End Date for{" "}
                <span className="font-medium text-[#0F172A]">
                  {activeCompany.name}
                </span>
                .
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFinishedOnly((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  finishedOnly
                    ? "border-[#DBEAFE] bg-[#EFF6FF] text-[#2563EB]"
                    : "border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {finishedOnly ? "Finished only" : "All with End Date"}
                </span>
              </button>
            </div>
          </div>

          {/* Calendar Controls */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5">
            <div className="mb-5 flex flex-col gap-3 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigatePeriod(-1)}
                  aria-label="Previous"
                  className="rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCursorDate(new Date())}
                  className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => navigatePeriod(1)}
                  aria-label="Next"
                  className="rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <h3 className="ml-2 text-base font-semibold text-[#0F172A]">
                  {periodTitle}
                </h3>
              </div>

              {/* Day / Week / Month View Switcher */}
              <div
                role="tablist"
                aria-label="Calendar view"
                className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1"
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
                          ? "bg-white text-[#2563EB] shadow-xs ring-1 ring-[#DBEAFE]"
                          : "text-[#64748B] hover:text-[#0F172A]"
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
                    className="h-24 animate-pulse rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]"
                  />
                ))}
              </div>
            ) : viewMode === "month" ? (
              <div>
                <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-[#64748B]">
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
                            ? "border-[#2563EB] bg-[#EFF6FF]/40"
                            : isCurrentMonth
                              ? "border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]"
                              : "border-[#E2E8F0]/60 bg-[#F8FAFC]/60 text-[#64748B]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                              isToday
                                ? "bg-[#2563EB] text-white"
                                : isCurrentMonth
                                  ? "text-[#0F172A]"
                                  : "text-[#64748B]"
                            }`}
                          >
                            {day.getDate()}
                          </span>
                          {dayTasks.length > 0 && (
                            <span className="text-[10px] font-medium text-[#2563EB] sm:hidden">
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
                                  status?.color ?? "emerald"
                                )}`}
                                title={task.deliverable_name}
                              >
                                {task.deliverable_name}
                              </div>
                            );
                          })}
                          {dayTasks.length > 3 && (
                            <p className="px-1 text-[10px] font-medium text-[#64748B]">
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
                          ? "border-[#2563EB] bg-[#EFF6FF]/35"
                          : "border-[#E2E8F0] bg-[#F8FAFC]/50"
                      }`}
                    >
                      <div className="mb-2.5 flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                        <span className="text-xs font-medium text-[#64748B]">
                          {day.toLocaleDateString("en-US", { weekday: "short" })}
                        </span>
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                            isToday
                              ? "bg-[#2563EB] text-white"
                              : "text-[#0F172A]"
                          }`}
                        >
                          {day.getDate()}
                        </span>
                      </div>

                      <div className="flex-1 space-y-2">
                        {dayTasks.length === 0 ? (
                          <p className="text-xs text-[#64748B]/70">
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
                                className="rounded-lg border border-[#E2E8F0] bg-white p-2 shadow-xs"
                              >
                                <p className="truncate text-xs font-semibold text-[#0F172A]">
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
                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-6 py-12 text-center">
                        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                          <CalendarIcon className="h-5 w-5" />
                        </div>
                        <p className="mt-3 text-sm font-medium text-[#0F172A]">
                          No finished briefs on this date
                        </p>
                        <p className="mt-1 text-xs text-[#64748B]">
                          Briefs marked as finished with an End Date on{" "}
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
                        className="flex flex-col justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:flex-row sm:items-center"
                      >
                        <div>
                          <h4 className="text-sm font-semibold text-[#0F172A]">
                            {task.deliverable_name}
                          </h4>
                          <p className="mt-1 text-xs text-[#64748B]">
                            {task.start_date
                              ? `Start: ${task.start_date} · `
                              : ""}
                            End: {task.end_date}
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
