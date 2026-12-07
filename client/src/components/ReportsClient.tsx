"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Layers,
  Printer,
  Search,
  Tag,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  ACTIVE_COMPANY_STORAGE_KEY,
  type Company,
} from "@/lib/companies";
import {
  addDaysISO,
  formatLongDate,
  formatShortDate,
  getOptionDotClass,
  getOptionHex,
  getPriorityMeta,
  isFinishedStatus,
  PRIORITIES,
  sortStatuses,
  todayISO,
  type TaskItem,
  type TaskOption,
} from "@/lib/tasks";
import {
  fetchCompanyData,
  getCachedCompanies,
  getCachedCompanyData,
  resolveActiveCompanyId,
  setCachedCompanyData,
  type CompanyData,
} from "@/lib/companyDataCache";
import { AddCompanyModal } from "./AddCompanyModal";
import { DashboardShell } from "./DashboardShell";
import { OptionBadge, PriorityFlag } from "./TaskBits";
import { mondayOf, WeekPicker } from "./WeekPicker";

interface ReportsClientProps {
  initialCompanies: Company[];
  userName?: string | null;
  userEmail?: string | null;
}

type PeriodKey = "week" | "this_week" | "last_week" | "this_month" | "last_month" | "last_30" | "this_quarter" | "this_year" | "all" | "custom";

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "this_week", label: "This week" },
  { key: "last_week", label: "Last week" },
  { key: "this_month", label: "This month" },
  { key: "last_month", label: "Last month" },
  { key: "last_30", label: "Last 30 days" },
  { key: "this_quarter", label: "This quarter" },
  { key: "this_year", label: "This year" },
  { key: "all", label: "All time" },
  { key: "custom", label: "Custom range" },
  { key: "week", label: "Selected week" },
];

const QUICK_PERIODS: PeriodKey[] = ["this_week", "last_week", "this_month", "last_month"];
const PERIOD_STORAGE_KEY = "reportsPeriod";

type RegisterView = "all" | "completed" | "open" | "overdue";

const SERIES = {
  created: { label: "Created", color: "#2563EB" },
  completed: { label: "Completed", color: "#059669" },
};

/* ---------- date helpers (local time, YYYY-MM-DD) ---------- */

function toISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function fromISO(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function tsToLocalISO(ts: string | null): string | null {
  return ts ? toISO(new Date(ts)) : null;
}
function daysBetween(a: string, b: string) {
  return Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86400000);
}

function resolvePeriod(key: PeriodKey, customFrom: string, customTo: string, weekStart: string): { from: string | null; to: string | null } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (key) {
    case "week":
      return { from: weekStart, to: addDaysISO(weekStart, 6) };
    case "this_week":
    case "last_week": {
      const mondayOffset = (now.getDay() + 6) % 7; // weeks start on Monday
      const monday = new Date(y, m, now.getDate() - mondayOffset - (key === "last_week" ? 7 : 0));
      const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
      return { from: toISO(monday), to: toISO(sunday) };
    }
    case "this_month":
      return { from: toISO(new Date(y, m, 1)), to: toISO(new Date(y, m + 1, 0)) };
    case "last_month":
      return { from: toISO(new Date(y, m - 1, 1)), to: toISO(new Date(y, m, 0)) };
    case "last_30":
      return { from: addDaysISO(todayISO(), -29), to: todayISO() };
    case "this_quarter": {
      const q = Math.floor(m / 3) * 3;
      return { from: toISO(new Date(y, q, 1)), to: toISO(new Date(y, q + 3, 0)) };
    }
    case "this_year":
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    case "custom":
      return { from: customFrom || null, to: customTo || null };
    default:
      return { from: null, to: null };
  }
}

/**
 * The date a brief "belongs" to for period filtering:
 * - completed briefs → the day they were completed (so "This week" lists everything finished this week)
 * - open briefs → their End Date, else the day they were created.
 */
function referenceDate(t: TaskItem, done: boolean) {
  if (done) {
    const completedDay = tsToLocalISO(t.completed_at);
    if (completedDay) return completedDay;
  }
  return t.end_date ?? (tsToLocalISO(t.created_at) as string);
}

/* ---------- breakdown ---------- */

interface BreakdownRow {
  id: string;
  label: string;
  color: string;
  total: number;
  done: number;
  open: number;
  overdue: number;
  rate: number;
}

function buildBreakdown(
  tasks: TaskItem[],
  options: TaskOption[],
  getId: (t: TaskItem) => string | null,
  isDone: (t: TaskItem) => boolean,
  unassignedLabel: string
): BreakdownRow[] {
  const today = todayISO();
  const optionMap = new Map(options.map((o) => [o.id, o]));
  const rows = new Map<string, BreakdownRow>();
  for (const t of tasks) {
    const rawId = getId(t);
    const opt = rawId ? optionMap.get(rawId) : undefined;
    const id = opt ? opt.id : "__none__";
    const row =
      rows.get(id) ??
      ({
        id,
        label: opt?.name ?? unassignedLabel,
        color: opt?.color ?? "slate",
        total: 0,
        done: 0,
        open: 0,
        overdue: 0,
        rate: 0,
      } as BreakdownRow);
    row.total++;
    if (isDone(t)) row.done++;
    else {
      row.open++;
      if (t.end_date && t.end_date < today) row.overdue++;
    }
    rows.set(id, row);
  }
  return [...rows.values()]
    .map((r) => ({ ...r, rate: r.total ? Math.round((r.done / r.total) * 100) : 0 }))
    .sort((a, b) => b.total - a.total);
}

/* ---------- trend buckets ---------- */

interface Bucket {
  key: string;
  label: string;
  start: string;
  end: string;
  created: number;
  completed: number;
}

function buildBuckets(from: string, to: string): Bucket[] {
  const span = daysBetween(from, to);
  const buckets: Bucket[] = [];
  if (span <= 14) {
    // daily (weekly reports)
    let cursor = fromISO(from);
    while (toISO(cursor) <= to) {
      const d = toISO(cursor);
      buckets.push({
        key: d,
        label: cursor.toLocaleDateString("en-US", { weekday: "short", day: "numeric" }),
        start: d,
        end: d,
        created: 0,
        completed: 0,
      });
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1);
    }
  } else if (span <= 92) {
    // weekly, Monday start
    const start = fromISO(from);
    const dow = (start.getDay() + 6) % 7;
    let cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate() - dow);
    while (toISO(cursor) <= to) {
      const s = toISO(cursor);
      const e = addDaysISO(s, 6);
      buckets.push({ key: s, label: formatShortDate(s), start: s, end: e, created: 0, completed: 0 });
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 7);
    }
  } else {
    const f = fromISO(from);
    let cursor = new Date(f.getFullYear(), f.getMonth(), 1);
    while (toISO(cursor) <= to) {
      const s = toISO(cursor);
      const e = toISO(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0));
      const sameYear = fromISO(from).getFullYear() === fromISO(to).getFullYear();
      buckets.push({
        key: s,
        label: cursor.toLocaleDateString("en-US", { month: "short", ...(sameYear ? {} : { year: "2-digit" }) }),
        start: s,
        end: e,
        created: 0,
        completed: 0,
      });
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    }
  }
  return buckets;
}

type SortKey = "name" | "source" | "type" | "status" | "priority" | "start" | "end" | "completed";

/** Professional, read-only Briefs Report with period filter, KPIs, trend, breakdowns, and export. */
export function ReportsClient({ initialCompanies, userName, userEmail }: ReportsClientProps) {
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
  const [loadError, setLoadError] = useState<string | null>(null);

  const [period, setPeriodState] = useState<PeriodKey>("this_week");
  const [registerView, setRegisterView] = useState<RegisterView>("all");

  useEffect(() => {
    try {
      const stored = localStorage.getItem(PERIOD_STORAGE_KEY) as PeriodKey | null;
      if (stored && stored !== "week" && PERIODS.some((p) => p.key === stored)) {
        void Promise.resolve().then(() => setPeriodState(stored));
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

  function setPeriod(next: PeriodKey) {
    setPeriodState(next);
    try {
      localStorage.setItem(PERIOD_STORAGE_KEY, next);
    } catch {
      /* storage unavailable */
    }
  }
  const [customFrom, setCustomFrom] = useState(() => addDaysISO(todayISO(), -29));
  const [customTo, setCustomTo] = useState(() => todayISO());
  const [weekStart, setWeekStart] = useState(() => mondayOf(todayISO()));

  function selectWeek(monday: string) {
    setWeekStart(monday);
    setPeriod("week");
  }

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("end");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [generatedAt, setGeneratedAt] = useState("");

  const applyCompanyData = useCallback((data: CompanyData) => {
    setBriefSources(data.briefSources);
    setTaskTypes(data.taskTypes);
    setTaskStatuses(data.taskStatuses);
    setTasks(data.tasks);
  }, []);

  const loadReportData = useCallback(
    async (companyId: string) => {
      try {
        const { data, companies: latest, error } = await fetchCompanyData(companyId);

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
        setLoadError(error);
        if (data) applyCompanyData(data);
        setGeneratedAt(
          new Date().toLocaleString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })
        );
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
    void loadReportData(resolvedId);
  }, [initialCompanies, loadReportData, router]);

  useEffect(() => {
    if (loading || !activeCompanyId) return;
    setCachedCompanyData(activeCompanyId, { briefSources, taskTypes, taskStatuses, tasks });
  }, [loading, activeCompanyId, briefSources, taskTypes, taskStatuses, tasks]);

  const activeCompany = useMemo(
    () => companies.find((c) => c.id === activeCompanyId) ?? companies[0],
    [companies, activeCompanyId]
  );

  const sourceMap = useMemo(() => new Map(briefSources.map((s) => [s.id, s])), [briefSources]);
  const typeMap = useMemo(() => new Map(taskTypes.map((t) => [t.id, t])), [taskTypes]);
  const statusMap = useMemo(() => new Map(taskStatuses.map((s) => [s.id, s])), [taskStatuses]);
  const orderedStatuses = useMemo(() => sortStatuses(taskStatuses), [taskStatuses]);

  const isDone = useCallback(
    (t: TaskItem) => (t.status_id ? isFinishedStatus(statusMap.get(t.status_id)) : false),
    [statusMap]
  );

  const range = useMemo(() => resolvePeriod(period, customFrom, customTo, weekStart), [period, customFrom, customTo, weekStart]);
  const periodLabel = useMemo(() => {
    if (!range.from && !range.to) return "All time";
    return `${formatLongDate(range.from)} – ${formatLongDate(range.to)}`;
  }, [range]);

  const scoped = useMemo(
    () =>
      tasks.filter((t) => {
        const ref = referenceDate(t, isDone(t));
        if (range.from && ref < range.from) return false;
        if (range.to && ref > range.to) return false;
        return true;
      }),
    [tasks, range, isDone]
  );

  /* ---------- KPIs ---------- */
  const kpis = useMemo(() => {
    const today = todayISO();
    const total = scoped.length;
    let done = 0;
    let overdue = 0;
    let onTime = 0;
    let withDeadline = 0;
    let turnaroundSum = 0;
    let turnaroundN = 0;
    for (const t of scoped) {
      if (isDone(t)) {
        done++;
        const completedDay = tsToLocalISO(t.completed_at);
        if (t.end_date && completedDay) {
          withDeadline++;
          if (completedDay <= t.end_date) onTime++;
        }
        const startDay = t.start_date ?? tsToLocalISO(t.created_at);
        if (completedDay && startDay) {
          turnaroundSum += Math.max(0, daysBetween(startDay, completedDay));
          turnaroundN++;
        }
      } else if (t.end_date && t.end_date < today) {
        overdue++;
      }
    }
    return {
      total,
      done,
      open: total - done,
      overdue,
      rate: total ? Math.round((done / total) * 100) : 0,
      onTimeRate: withDeadline ? Math.round((onTime / withDeadline) * 100) : null,
      onTime,
      withDeadline,
      avgTurnaround: turnaroundN ? turnaroundSum / turnaroundN : null,
    };
  }, [scoped, isDone]);

  /* ---------- Trend ---------- */
  const trend = useMemo(() => {
    let from = range.from;
    let to = range.to;
    if (!from || !to) {
      const dates = tasks.flatMap((t) => [tsToLocalISO(t.created_at), tsToLocalISO(t.completed_at)]).filter(Boolean) as string[];
      if (dates.length === 0) return [];
      from = from ?? dates.reduce((a, b) => (a < b ? a : b));
      to = to ?? todayISO();
    }
    if (from > to) return [];
    const buckets = buildBuckets(from, to);
    for (const t of tasks) {
      const c = tsToLocalISO(t.created_at);
      const d = isDone(t) ? tsToLocalISO(t.completed_at) : null;
      for (const b of buckets) {
        if (c && c >= b.start && c <= b.end && c >= from && c <= to) b.created++;
        if (d && d >= b.start && d <= b.end && d >= from && d <= to) b.completed++;
      }
    }
    return buckets;
  }, [tasks, range, isDone]);

  /* ---------- Breakdowns ---------- */
  const statusRows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of scoped) {
      const key = t.status_id && statusMap.has(t.status_id) ? t.status_id : "__none__";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const rows = orderedStatuses
      .filter((s) => counts.has(s.id))
      .map((s) => ({ id: s.id, label: s.name, color: s.color, count: counts.get(s.id) ?? 0 }));
    if (counts.has("__none__")) rows.unshift({ id: "__none__", label: "No Status", color: "slate", count: counts.get("__none__") ?? 0 });
    return rows;
  }, [scoped, statusMap, orderedStatuses]);

  const sourceRows = useMemo(
    () => buildBreakdown(scoped, briefSources, (t) => t.brief_source_id, isDone, "No Brief Source"),
    [scoped, briefSources, isDone]
  );
  const typeRows = useMemo(
    () => buildBreakdown(scoped, taskTypes, (t) => t.type_id, isDone, "No Type"),
    [scoped, taskTypes, isDone]
  );

  const priorityRows = useMemo(() => {
    const open = scoped.filter((t) => !isDone(t));
    const rows = PRIORITIES.map((p) => ({
      key: p.value as string,
      label: p.label,
      count: open.filter((t) => t.priority === p.value).length,
    }));
    rows.push({ key: "none", label: "No priority", count: open.filter((t) => !t.priority).length });
    return { rows, total: open.length };
  }, [scoped, isDone]);

  /* ---------- Attention (as of today, all periods) ---------- */
  const attention = useMemo(() => {
    const today = todayISO();
    const weekEnd = addDaysISO(today, 7);
    const open = tasks.filter((t) => !isDone(t) && t.end_date);
    const overdue = open
      .filter((t) => (t.end_date as string) < today)
      .sort((a, b) => (a.end_date as string).localeCompare(b.end_date as string));
    const upcoming = open
      .filter((t) => (t.end_date as string) >= today && (t.end_date as string) <= weekEnd)
      .sort((a, b) => (a.end_date as string).localeCompare(b.end_date as string));
    return { overdue, upcoming };
  }, [tasks, isDone]);

  /* ---------- Register views ---------- */
  const registerCounts = useMemo(() => {
    const today = todayISO();
    let completed = 0;
    let open = 0;
    let overdue = 0;
    for (const t of scoped) {
      if (isDone(t)) completed++;
      else {
        open++;
        if (t.end_date && t.end_date < today) overdue++;
      }
    }
    return { all: scoped.length, completed, open, overdue };
  }, [scoped, isDone]);

  /* ---------- Detail table ---------- */
  const tableRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const today = todayISO();
    const rows = scoped.filter((t) => {
      if (registerView === "completed" && !isDone(t)) return false;
      if (registerView === "open" && isDone(t)) return false;
      if (registerView === "overdue" && (isDone(t) || !t.end_date || t.end_date >= today)) return false;
      if (q && !t.deliverable_name.toLowerCase().includes(q)) return false;
      if (statusFilter !== "all" && (t.status_id ?? "none") !== statusFilter) return false;
      if (sourceFilter !== "all" && (t.brief_source_id ?? "none") !== sourceFilter) return false;
      return true;
    });
    const val = (t: TaskItem): string | number => {
      switch (sortKey) {
        case "name":
          return t.deliverable_name.toLowerCase();
        case "source":
          return (t.brief_source_id && sourceMap.get(t.brief_source_id)?.name.toLowerCase()) || "￿";
        case "type":
          return (t.type_id && typeMap.get(t.type_id)?.name.toLowerCase()) || "￿";
        case "status":
          return t.status_id ? statusMap.get(t.status_id)?.position ?? 999 : 1000;
        case "priority":
          return getPriorityMeta(t.priority)?.rank ?? 9;
        case "start":
          return t.start_date ?? "￿";
        case "end":
          return t.end_date ?? "￿";
        case "completed":
          return t.completed_at ?? "￿";
      }
    };
    return [...rows].sort((a, b) => {
      const va = val(a);
      const vb = val(b);
      const cmp = va < vb ? -1 : va > vb ? 1 : 0;
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [scoped, searchQuery, statusFilter, sourceFilter, sortKey, sortDir, sourceMap, typeMap, statusMap, registerView, isDone]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function exportCsv() {
    const header = ["Deliverable Name", "Brief Source", "Type", "Status", "Priority", "Start Date", "End Date", "Completed On", "On Time", "Notes"];
    const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const lines = tableRows.map((t) => {
      const completed = tsToLocalISO(t.completed_at);
      const onTime = isDone(t) && t.end_date && completed ? (completed <= t.end_date ? "Yes" : "No") : "";
      return [
        t.deliverable_name,
        (t.brief_source_id && sourceMap.get(t.brief_source_id)?.name) || "",
        (t.type_id && typeMap.get(t.type_id)?.name) || "",
        (t.status_id && statusMap.get(t.status_id)?.name) || "",
        getPriorityMeta(t.priority)?.label ?? "",
        t.start_date ?? "",
        t.end_date ?? "",
        isDone(t) ? completed ?? "" : "",
        onTime,
        t.description ?? "",
      ]
        .map((v) => esc(String(v)))
        .join(",");
    });
    const csv = "﻿" + [header.join(","), ...lines].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = (activeCompany?.name ?? "company").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    a.href = url;
    a.download = `briefs-report-${slug}-${todayISO()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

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
    void loadReportData(companyId);
  }

  function handleCompanyAdded(newCompany: Company) {
    setCompanies((prev) => [...prev, newCompany]);
    setActiveCompanyId(newCompany.id);
    localStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, newCompany.id);
    setTasks([]);
    setBriefSources([]);
    setTaskTypes([]);
    setTaskStatuses([]);
    setLoading(false);
  }

  if (!activeCompany) return null;

  const dash = loading ? "—" : null;
  const controlClass =
    "h-9 rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-3 text-xs font-medium text-[var(--tm-0f172a)] focus:border-[var(--tm-2563eb)] focus:outline-none";

  return (
    <>
      <DashboardShell
        title={`Reports · ${activeCompany.name}`}
        userName={userName}
        userEmail={userEmail}
        companies={companies}
        activeCompany={activeCompany}
        onSelectCompany={handleSelectCompany}
        onOpenAddModal={() => setAddModalOpen(true)}
      >
        <div className="report-root mx-auto max-w-6xl space-y-6 print:max-w-none print:space-y-5">
          {/* Print-only letterhead */}
          <div className="hidden border-b-2 border-[var(--tm-0f172a)] pb-3 print:block">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.2em] text-[var(--tm-64748b)] uppercase">TaskMaster · Briefs Report</p>
                <h1 className="mt-1 text-2xl font-semibold text-[var(--tm-0f172a)]">{activeCompany.name}</h1>
              </div>
              <div className="text-right text-[11px] text-[var(--tm-475569)]">
                <p>
                  <span className="font-semibold">Period:</span> {periodLabel}
                </p>
                <p>
                  <span className="font-semibold">Generated:</span> {generatedAt}
                </p>
                {userName && (
                  <p>
                    <span className="font-semibold">Prepared by:</span> {userName}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Header */}
          <div className="flex flex-col gap-4 print:hidden lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--tm-0f172a)]">
                {period === "week" || period === "this_week" || period === "last_week" ? "Weekly Briefs Report" : "Briefs Report"}
              </h2>
              <p className="mt-1 text-sm text-[var(--tm-64748b)]">
                <span className="font-medium text-[var(--tm-0f172a)]">{activeCompany.name}</span> · {periodLabel}
                {generatedAt && <span className="text-[var(--tm-94a3b8)]"> · Updated {generatedAt}</span>}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="Report period" className="inline-flex h-9 items-center rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] p-0.5">
                {QUICK_PERIODS.map((key) => {
                  const active = period === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPeriod(key)}
                      aria-pressed={active}
                      className={`h-full rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                        active ? "bg-[var(--tm-surface)] text-[var(--tm-2563eb)] shadow-xs" : "text-[var(--tm-64748b)] hover:text-[var(--tm-0f172a)]"
                      }`}
                    >
                      {PERIODS.find((p) => p.key === key)?.label}
                    </button>
                  );
                })}
              </div>
              <WeekPicker weekStart={weekStart} active={period === "week"} onChange={selectWeek} />
              <select
                value={QUICK_PERIODS.includes(period) || period === "week" ? "" : period}
                onChange={(e) => e.target.value && setPeriod(e.target.value as PeriodKey)}
                aria-label="More periods"
                className={`${controlClass} ${QUICK_PERIODS.includes(period) || period === "week" ? "text-[var(--tm-64748b)]" : "border-[var(--tm-bfdbfe)] text-[var(--tm-2563eb)]"}`}
              >
                <option value="">More periods…</option>
                {PERIODS.filter((p) => !QUICK_PERIODS.includes(p.key) && p.key !== "week").map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
              {period === "custom" && (
                <div className="flex items-center gap-1.5">
                  <input type="date" value={customFrom} max={customTo} onChange={(e) => setCustomFrom(e.target.value)} aria-label="From" className={controlClass} />
                  <span className="text-xs text-[var(--tm-64748b)]">to</span>
                  <input type="date" value={customTo} min={customFrom} onChange={(e) => setCustomTo(e.target.value)} aria-label="To" className={controlClass} />
                </div>
              )}
              <button
                type="button"
                onClick={exportCsv}
                disabled={loading || tableRows.length === 0}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-3 text-xs font-medium text-[var(--tm-0f172a)] shadow-xs hover:bg-[var(--tm-f8fafc)] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5 text-[var(--tm-64748b)]" /> Export CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--tm-ink)] px-3 text-xs font-medium text-white shadow-xs hover:bg-[var(--tm-1e293b)]"
              >
                <Printer className="h-3.5 w-3.5" /> Print / PDF
              </button>
            </div>
          </div>

          {loadError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 print:hidden">
              {loadError}
            </div>
          )}

          <p className="text-[11px] text-[var(--tm-94a3b8)] print:text-[10px]">
            Completed briefs are counted in the period they were completed. Open briefs are counted by their End Date (or created date when no End Date is set).
          </p>

          {/* Period summary */}
          {!loading && (
            <section
              aria-label="Period summary"
              className="rounded-xl border border-[var(--tm-dbeafe)] bg-gradient-to-r from-[var(--tm-eff6ff)] to-[var(--tm-surface)] px-5 py-4 print:border-[var(--tm-cbd5e1)] print:bg-none"
            >
              <p className="text-[11px] font-semibold tracking-wide text-[var(--tm-2563eb)] uppercase">
                {PERIODS.find((p) => p.key === period)?.label ?? "Period"} summary · {periodLabel}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--tm-0f172a)]">
                {kpis.total === 0 ? (
                  <>No briefs in this period.</>
                ) : (
                  <>
                    <strong>{kpis.total}</strong> brief{kpis.total === 1 ? "" : "s"} in this period ·{" "}
                    <strong className="text-emerald-700">{kpis.done}</strong> completed ({kpis.rate}%) ·{" "}
                    <strong>{kpis.open}</strong> still open
                    {kpis.overdue > 0 && (
                      <>
                        {" "}· <strong className="text-red-600">{kpis.overdue}</strong> overdue
                      </>
                    )}
                    {kpis.onTimeRate != null && <> · {kpis.onTimeRate}% delivered on time</>}.
                  </>
                )}
              </p>
            </section>
          )}

          {/* KPIs */}
          <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6 print:grid-cols-6">
            <Kpi icon={FileSpreadsheet} label="Total briefs" value={dash ?? kpis.total} sub={dash ? "" : `${kpis.open} open`} />
            <Kpi icon={CheckCircle2} label="Completed" value={dash ?? kpis.done} sub={dash ? "" : `${kpis.rate}% of total`} tone="good" />
            <Kpi icon={TrendingUp} label="Completion rate" value={dash ?? `${kpis.rate}%`} progress={loading ? undefined : kpis.rate} />
            <Kpi
              icon={AlertTriangle}
              label="Overdue"
              value={dash ?? kpis.overdue}
              sub={dash ? "" : kpis.overdue ? "Open past End Date" : "Nothing overdue"}
              tone={kpis.overdue > 0 ? "bad" : undefined}
            />
            <Kpi
              icon={Target}
              label="On-time delivery"
              value={dash ?? (kpis.onTimeRate == null ? "—" : `${kpis.onTimeRate}%`)}
              sub={dash ? "" : kpis.withDeadline ? `${kpis.onTime} of ${kpis.withDeadline} with End Date` : "No completed briefs with End Date"}
            />
            <Kpi
              icon={Clock}
              label="Avg. turnaround"
              value={dash ?? (kpis.avgTurnaround == null ? "—" : `${kpis.avgTurnaround.toFixed(1)} d`)}
              sub={dash ? "" : "Start → completion"}
            />
          </section>

          {/* Detail table */}
          <section className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-base font-semibold text-[var(--tm-0f172a)]">Brief register</h3>
                <div role="tablist" aria-label="Register view" className="flex items-center gap-1 print:hidden">
                  {(
                    [
                      ["all", "All"],
                      ["open", "Open"],
                      ["completed", "Completed"],
                      ["overdue", "Overdue"],
                    ] as [RegisterView, string][]
                  ).map(([key, label]) => {
                    const active = registerView === key;
                    const count = registerCounts[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setRegisterView(key)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? key === "overdue"
                              ? "border-red-200 bg-red-50 text-red-700"
                              : "border-[var(--tm-bfdbfe)] bg-[var(--tm-eff6ff)] text-[var(--tm-2563eb)]"
                            : "border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] text-[var(--tm-64748b)] hover:text-[var(--tm-0f172a)]"
                        }`}
                      >
                        {label}
                        <span className="tabular-nums opacity-80">{loading ? "–" : count}</span>
                      </button>
                    );
                  })}
                </div>
                <span className="hidden text-xs text-[var(--tm-64748b)] print:inline">({tableRows.length})</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <div className="relative flex-1 sm:flex-none">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tm-64748b)]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search briefs..."
                    className="h-8 w-full rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] pr-2.5 pl-8 text-xs focus:border-[var(--tm-2563eb)] focus:bg-[var(--tm-surface)] focus:outline-none sm:w-44"
                  />
                </div>
                <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} aria-label="Filter by brief source" className="h-8 rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-2.5 text-xs font-medium">
                  <option value="all">All sources</option>
                  {briefSources.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                  <option value="none">No source</option>
                </select>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status" className="h-8 rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-2.5 text-xs font-medium">
                  <option value="all">All statuses</option>
                  {orderedStatuses.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                  <option value="none">No status</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] shadow-xs print:overflow-visible print:shadow-none">
              <table className="w-full min-w-[860px] border-collapse text-left text-sm print:min-w-0 print:text-[10px]">
                <thead>
                  <tr className="border-b border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] text-[11px] font-semibold tracking-wide text-[var(--tm-64748b)] uppercase">
                    {(
                      [
                        ["name", "Deliverable"],
                        ["source", "Brief Source"],
                        ["type", "Type"],
                        ["status", "Status"],
                        ["priority", "Priority"],
                        ["start", "Start"],
                        ["end", "End"],
                        ["completed", "Completed"],
                      ] as [SortKey, string][]
                    ).map(([key, label]) => (
                      <th key={key} className="px-3 py-2.5" aria-sort={sortKey === key ? (sortDir === "asc" ? "ascending" : "descending") : "none"}>
                        <button type="button" onClick={() => toggleSort(key)} className="inline-flex items-center gap-1 uppercase hover:text-[var(--tm-0f172a)]">
                          {label}
                          {sortKey === key &&
                            (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--tm-f1f5f9)]">
                  {loading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i}>
                        {Array.from({ length: 8 }).map((__, j) => (
                          <td key={j} className="px-3 py-3">
                            <div className="h-3.5 w-20 animate-pulse rounded bg-slate-200" />
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : tableRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-sm text-[var(--tm-64748b)]">
                        No briefs in this period{searchQuery || statusFilter !== "all" || sourceFilter !== "all" ? " match the filters" : ""}.
                      </td>
                    </tr>
                  ) : (
                    tableRows.map((t) => {
                      const done = isDone(t);
                      const completedDay = tsToLocalISO(t.completed_at);
                      const late = done
                        ? Boolean(t.end_date && completedDay && completedDay > t.end_date)
                        : Boolean(t.end_date && t.end_date < todayISO());
                      return (
                        <tr key={t.id} className="break-inside-avoid hover:bg-[var(--tm-f8fafc)]/70">
                          <td className="max-w-[16rem] px-3 py-2.5 font-medium text-[var(--tm-0f172a)]">
                            <span className="line-clamp-2">{t.deliverable_name}</span>
                          </td>
                          <td className="px-3 py-2.5">
                            <OptionBadge option={t.brief_source_id ? sourceMap.get(t.brief_source_id) : null} size="xs" />
                          </td>
                          <td className="px-3 py-2.5">
                            <OptionBadge option={t.type_id ? typeMap.get(t.type_id) : null} size="xs" />
                          </td>
                          <td className="px-3 py-2.5">
                            <OptionBadge option={t.status_id ? statusMap.get(t.status_id) : null} size="xs" showDot />
                          </td>
                          <td className="px-3 py-2.5">
                            <PriorityFlag priority={t.priority} />
                          </td>
                          <td className="px-3 py-2.5 text-xs whitespace-nowrap text-[var(--tm-475569)]">{formatShortDate(t.start_date)}</td>
                          <td className={`px-3 py-2.5 text-xs whitespace-nowrap ${late && !done ? "font-semibold text-red-600" : "text-[var(--tm-475569)]"}`}>
                            {formatShortDate(t.end_date)}
                          </td>
                          <td className="px-3 py-2.5 text-xs whitespace-nowrap">
                            {done && completedDay ? (
                              <span className={late ? "text-amber-700" : "text-emerald-700"}>
                                {formatShortDate(completedDay)}
                                {t.end_date && <span className="ml-1 text-[10px] font-semibold">{late ? "LATE" : "ON TIME"}</span>}
                              </span>
                            ) : (
                              <span className="text-[var(--tm-cbd5e1)]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Analytics */}
          <div className="space-y-4 print:break-before-page">
          <h3 className="pt-2 text-base font-semibold text-[var(--tm-0f172a)]">Analysis</h3>
          {/* Trend + Status */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-5 print:grid-cols-5">
            <Panel title="Created vs. completed" icon={TrendingUp} className="lg:col-span-3 print:col-span-3">
              <TrendChart buckets={trend} loading={loading} />
            </Panel>
            <Panel title="Status distribution" icon={CheckCircle2} className="lg:col-span-2 print:col-span-2">
              <StatusDistribution rows={statusRows} total={scoped.length} loading={loading} />
            </Panel>
          </section>

          {/* Breakdowns */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2 print:grid-cols-2">
            <Panel title="By brief source" icon={Tag}>
              <BreakdownTable rows={sourceRows} loading={loading} />
            </Panel>
            <Panel title="By type" icon={Layers}>
              <BreakdownTable rows={typeRows} loading={loading} />
            </Panel>
          </section>

          {/* Attention + priority */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3 print:grid-cols-3">
            <Panel title={`Overdue (${attention.overdue.length})`} icon={AlertTriangle} note="As of today">
              <AttentionList
                items={attention.overdue}
                empty="No overdue briefs."
                render={(t) => (
                  <span className="font-medium text-red-600">{daysBetween(t.end_date as string, todayISO())}d late</span>
                )}
              />
            </Panel>
            <Panel title={`Due in next 7 days (${attention.upcoming.length})`} icon={CalendarClock} note="As of today">
              <AttentionList
                items={attention.upcoming}
                empty="Nothing due this week."
                render={(t) => <span className="text-[var(--tm-475569)]">{formatShortDate(t.end_date)}</span>}
              />
            </Panel>
            <Panel title="Open briefs by priority" icon={Target}>
              {loading ? (
                <SkeletonLines />
              ) : priorityRows.total === 0 ? (
                <p className="text-xs text-[var(--tm-64748b)]">No open briefs in this period.</p>
              ) : (
                <ul className="space-y-2.5">
                  {priorityRows.rows.map((r) => {
                    const pct = Math.round((r.count / priorityRows.total) * 100);
                    return (
                      <li key={r.key} className="text-xs">
                        <div className="mb-1 flex items-center justify-between">
                          {r.key === "none" ? (
                            <span className="text-[var(--tm-64748b)]">{r.label}</span>
                          ) : (
                            <PriorityFlag priority={r.key as TaskItem["priority"]} />
                          )}
                          <span className="tabular-nums text-[var(--tm-475569)]">
                            {r.count} <span className="text-[var(--tm-94a3b8)]">({pct}%)</span>
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--tm-f1f5f9)]">
                          <div className="h-full rounded-full bg-[var(--tm-2563eb)]" style={{ width: `${pct}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </section>
          </div>


          <p className="hidden pt-2 text-center text-[9px] text-[var(--tm-94a3b8)] print:block">
            {activeCompany.name} · Briefs Report · {periodLabel} · Generated {generatedAt}
          </p>
        </div>
      </DashboardShell>

      {addModalOpen && (
        <AddCompanyModal isOpen={addModalOpen} onClose={() => setAddModalOpen(false)} onCompanyAdded={handleCompanyAdded} />
      )}
    </>
  );
}

/* ================= sub-components ================= */

function Kpi({
  icon: Icon,
  label,
  value,
  sub,
  tone,
  progress,
}: {
  icon: typeof Tag;
  label: string;
  value: string | number;
  sub?: string;
  tone?: "good" | "bad";
  progress?: number;
}) {
  return (
    <div className="flex flex-col rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-4 shadow-xs print:p-3 print:shadow-none">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold tracking-wide text-[var(--tm-64748b)] uppercase">{label}</p>
        <Icon
          className={`h-4 w-4 ${tone === "bad" ? "text-red-500" : tone === "good" ? "text-emerald-600" : "text-[var(--tm-94a3b8)]"}`}
        />
      </div>
      <p
        className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
          tone === "bad" ? "text-red-600" : "text-[var(--tm-0f172a)]"
        }`}
      >
        {value}
      </p>
      {progress !== undefined ? (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--tm-f1f5f9)]">
          <div className="h-full rounded-full bg-[var(--tm-059669)]" style={{ width: `${progress}%` }} />
        </div>
      ) : (
        sub && <p className="mt-1 text-[11px] text-[var(--tm-94a3b8)]">{sub}</p>
      )}
    </div>
  );
}

function Panel({
  title,
  icon: Icon,
  note,
  className = "",
  children,
}: {
  title: string;
  icon: typeof Tag;
  note?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`break-inside-avoid rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-5 shadow-xs print:p-4 print:shadow-none ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--tm-0f172a)]">
          <Icon className="h-4 w-4 text-[var(--tm-2563eb)]" />
          {title}
        </h3>
        {note && <span className="text-[11px] text-[var(--tm-94a3b8)]">{note}</span>}
      </div>
      {children}
    </div>
  );
}

function SkeletonLines() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-3.5 animate-pulse rounded bg-slate-100" style={{ width: `${90 - i * 15}%` }} />
      ))}
    </div>
  );
}

function TrendChart({ buckets, loading }: { buckets: Bucket[]; loading: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  if (loading) return <div className="h-56 animate-pulse rounded-lg bg-slate-50" />;
  if (buckets.length === 0 || buckets.every((b) => b.created === 0 && b.completed === 0)) {
    return <p className="flex h-56 items-center justify-center text-xs text-[var(--tm-64748b)]">No activity in this period.</p>;
  }

  const W = 640;
  const H = 220;
  const pad = { l: 32, r: 8, t: 10, b: 26 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const max = Math.max(1, ...buckets.map((b) => Math.max(b.created, b.completed)));
  const niceMax = max <= 4 ? max : Math.ceil(max / 4) * 4;
  const ticks = Array.from({ length: Math.min(niceMax, 4) + 1 }, (_, i) => Math.round((niceMax / Math.min(niceMax, 4)) * i));
  const slot = innerW / buckets.length;
  const barW = Math.max(3, Math.min(18, (slot - 6) / 2));
  const y = (v: number) => pad.t + innerH - (v / niceMax) * innerH;
  const labelEvery = Math.ceil(buckets.length / 10);

  const hovered = hover != null ? buckets[hover] : null;

  return (
    <div>
      <div className="mb-3 flex items-center gap-4 text-xs text-[var(--tm-475569)]">
        {Object.values(SERIES).map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
        <span className="ml-auto text-[var(--tm-64748b)]">
          {hovered
            ? `${hovered.label}: ${hovered.created} created · ${hovered.completed} completed`
            : `${buckets.reduce((a, b) => a + b.created, 0)} created · ${buckets.reduce((a, b) => a + b.completed, 0)} completed`}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Briefs created versus completed over time" onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} style={{ stroke: "var(--tm-f1f5f9)" }} strokeWidth={1} />
            <text x={pad.l - 6} y={y(t) + 3} textAnchor="end" fontSize={10} style={{ fill: "var(--tm-94a3b8)" }}>
              {t}
            </text>
          </g>
        ))}
        {buckets.map((b, i) => {
          const cx = pad.l + slot * i + slot / 2;
          const active = hover === i;
          return (
            <g key={b.key} onMouseEnter={() => setHover(i)}>
              <rect x={pad.l + slot * i} y={pad.t} width={slot} height={innerH} style={{ fill: active ? "var(--tm-f8fafc)" : "transparent" }} />
              {b.created > 0 && (
                <rect x={cx - barW - 1} y={y(b.created)} width={barW} height={y(0) - y(b.created)} rx={3} fill={SERIES.created.color}>
                  <title>{`${b.label}: ${b.created} created`}</title>
                </rect>
              )}
              {b.completed > 0 && (
                <rect x={cx + 1} y={y(b.completed)} width={barW} height={y(0) - y(b.completed)} rx={3} fill={SERIES.completed.color}>
                  <title>{`${b.label}: ${b.completed} completed`}</title>
                </rect>
              )}
              {i % labelEvery === 0 && (
                <text x={cx} y={H - 8} textAnchor="middle" fontSize={10} style={{ fill: "var(--tm-64748b)" }}>
                  {b.label}
                </text>
              )}
            </g>
          );
        })}
        <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} style={{ stroke: "var(--tm-cbd5e1)" }} strokeWidth={1} />
      </svg>
    </div>
  );
}

function StatusDistribution({
  rows,
  total,
  loading,
}: {
  rows: { id: string; label: string; color: string; count: number }[];
  total: number;
  loading: boolean;
}) {
  if (loading) return <SkeletonLines />;
  if (total === 0) return <p className="text-xs text-[var(--tm-64748b)]">No briefs in this period.</p>;
  return (
    <div>
      <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Status distribution">
        {rows.map((r) => (
          <div
            key={r.id}
            title={`${r.label}: ${r.count}`}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{ width: `${(r.count / total) * 100}%`, background: getOptionHex(r.color) }}
          />
        ))}
      </div>
      <ul className="mt-4 divide-y divide-[var(--tm-f1f5f9)]">
        {rows.map((r) => {
          const pct = Math.round((r.count / total) * 100);
          return (
            <li key={r.id} className="flex items-center justify-between py-2 text-xs">
              <span className="inline-flex min-w-0 items-center gap-2 font-medium text-[var(--tm-0f172a)]">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${getOptionDotClass(r.color)}`} />
                <span className="truncate">{r.label}</span>
              </span>
              <span className="tabular-nums text-[var(--tm-475569)]">
                {r.count} <span className="inline-block w-10 text-right text-[var(--tm-94a3b8)]">{pct}%</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function BreakdownTable({ rows, loading }: { rows: BreakdownRow[]; loading: boolean }) {
  if (loading) return <SkeletonLines />;
  if (rows.length === 0) return <p className="text-xs text-[var(--tm-64748b)]">No briefs in this period.</p>;
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full min-w-[420px] text-xs">
        <thead>
          <tr className="border-b border-[var(--tm-e2e8f0)] text-[10px] font-semibold tracking-wide text-[var(--tm-94a3b8)] uppercase">
            <th className="px-1 py-2 text-left">Name</th>
            <th className="px-1 py-2 text-right">Total</th>
            <th className="px-1 py-2 text-right">Done</th>
            <th className="px-1 py-2 text-right">Open</th>
            <th className="px-1 py-2 text-right">Overdue</th>
            <th className="w-32 px-1 py-2 text-left">Completion</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--tm-f1f5f9)]">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="max-w-[10rem] px-1 py-2">
                <span className="inline-flex min-w-0 items-center gap-2 font-medium text-[var(--tm-0f172a)]">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${getOptionDotClass(r.color)}`} />
                  <span className="truncate">{r.label}</span>
                </span>
              </td>
              <td className="px-1 py-2 text-right font-semibold tabular-nums text-[var(--tm-0f172a)]">{r.total}</td>
              <td className="px-1 py-2 text-right tabular-nums text-[var(--tm-475569)]">{r.done}</td>
              <td className="px-1 py-2 text-right tabular-nums text-[var(--tm-475569)]">{r.open}</td>
              <td className={`px-1 py-2 text-right tabular-nums ${r.overdue ? "font-semibold text-red-600" : "text-[var(--tm-cbd5e1)]"}`}>
                {r.overdue}
              </td>
              <td className="px-1 py-2">
                <div className="flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--tm-f1f5f9)]">
                    <div className="h-full rounded-full bg-[var(--tm-059669)]" style={{ width: `${r.rate}%` }} />
                  </div>
                  <span className="w-8 text-right tabular-nums text-[var(--tm-475569)]">{r.rate}%</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AttentionList({
  items,
  empty,
  render,
}: {
  items: TaskItem[];
  empty: string;
  render: (t: TaskItem) => React.ReactNode;
}) {
  if (items.length === 0) return <p className="text-xs text-[var(--tm-64748b)]">{empty}</p>;
  const shown = items.slice(0, 8);
  return (
    <ul className="divide-y divide-[var(--tm-f1f5f9)]">
      {shown.map((t) => (
        <li key={t.id} className="flex items-center justify-between gap-3 py-2 text-xs">
          <span className="min-w-0 truncate font-medium text-[var(--tm-0f172a)]">{t.deliverable_name}</span>
          <span className="shrink-0 whitespace-nowrap">{render(t)}</span>
        </li>
      ))}
      {items.length > shown.length && (
        <li className="pt-2 text-[11px] text-[var(--tm-94a3b8)]">+{items.length - shown.length} more</li>
      )}
    </ul>
  );
}
