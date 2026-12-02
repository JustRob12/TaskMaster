"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  Layers,
  Percent,
  Printer,
  Search,
  Tag,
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
import { StatCard } from "./StatCard";

interface ReportsClientProps {
  initialCompanies: Company[];
  userName?: string | null;
  userEmail?: string | null;
}

interface BreakdownRow {
  id: string;
  label: string;
  color: string;
  count: number;
  percentage: number;
}

function buildBreakdown(
  tasks: TaskItem[],
  options: TaskOption[],
  getId: (t: TaskItem) => string | null,
  unassignedLabel: string
): BreakdownRow[] {
  const total = tasks.length;
  if (total === 0) return [];

  const counts = new Map<string, number>();
  for (const task of tasks) {
    const key = getId(task) ?? "__unassigned__";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const optionMap = new Map(options.map((o) => [o.id, o]));
  const rows: BreakdownRow[] = [];

  for (const [key, count] of counts.entries()) {
    if (key === "__unassigned__") {
      rows.push({
        id: key,
        label: unassignedLabel,
        color: "slate",
        count,
        percentage: Math.round((count / total) * 100),
      });
    } else {
      const opt = optionMap.get(key);
      rows.push({
        id: key,
        label: opt?.name ?? unassignedLabel,
        color: opt?.color ?? "blue",
        count,
        percentage: Math.round((count / total) * 100),
      });
    }
  }

  return rows.sort((a, b) => b.count - a.count);
}

/** Read-only Briefs Report page displaying summary metrics, breakdowns, and a non-editable table. */
export function ReportsClient({
  initialCompanies,
  userName,
  userEmail,
}: ReportsClientProps) {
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

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");

  const loadReportData = useCallback(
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
              .eq("company_id", companyId)
              .order("name", { ascending: true }),
            supabase
              .from("task_types")
              .select(OPTION_SELECT_FIELDS)
              .eq("company_id", companyId)
              .order("name", { ascending: true }),
            supabase
              .from("task_statuses")
              .select(OPTION_SELECT_FIELDS)
              .eq("company_id", companyId)
              .order("name", { ascending: true }),
            supabase
              .from("tasks")
              .select(TASK_SELECT_FIELDS)
              .eq("company_id", companyId)
              .order("created_at", { ascending: false }),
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
    void loadReportData(resolvedId);
  }, [initialCompanies, loadReportData, router]);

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

  const finishedCount = useMemo(() => {
    return tasks.filter((task) => {
      const status = task.status_id ? statusMap.get(task.status_id) : null;
      return isFinishedStatusName(status?.name);
    }).length;
  }, [tasks, statusMap]);

  const completionRate =
    tasks.length > 0 ? Math.round((finishedCount / tasks.length) * 100) : 0;

  const statusBreakdown = useMemo(
    () => buildBreakdown(tasks, taskStatuses, (t) => t.status_id, "No Status"),
    [tasks, taskStatuses]
  );
  const sourceBreakdown = useMemo(
    () =>
      buildBreakdown(
        tasks,
        briefSources,
        (t) => t.brief_source_id,
        "No Brief Source"
      ),
    [tasks, briefSources]
  );
  const typeBreakdown = useMemo(
    () => buildBreakdown(tasks, taskTypes, (t) => t.type_id, "No Type"),
    [tasks, taskTypes]
  );

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const matchesSearch = task.deliverable_name
        .toLowerCase()
        .includes(searchQuery.trim().toLowerCase());
      const matchesStatus =
        statusFilter === "all" || task.status_id === statusFilter;
      const matchesSource =
        sourceFilter === "all" || task.brief_source_id === sourceFilter;
      return matchesSearch && matchesStatus && matchesSource;
    });
  }, [tasks, searchQuery, statusFilter, sourceFilter]);

  function handleSelectCompany(companyId: string) {
    if (companyId === activeCompanyId) return;
    setLoading(true);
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
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
                  Briefs Report
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-medium text-[#2563EB]">
                  <Eye className="h-3 w-3" />
                  <span>Read-only</span>
                </span>
              </div>
              <p className="mt-1 text-sm text-[#64748B]">
                Summary and deliverable breakdown for{" "}
                <span className="font-medium text-[#0F172A]">
                  {activeCompany.name}
                </span>
                .
              </p>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A] shadow-xs transition-colors hover:bg-[#F8FAFC] sm:self-auto"
            >
              <Printer className="h-3.5 w-3.5 text-[#64748B]" />
              <span>Print report</span>
            </button>
          </div>

          {/* KPI Summary Cards */}
          <section
            aria-label="Report summary"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <StatCard
              label="Total Briefs"
              value={loading ? "—" : tasks.length}
              icon={<FileSpreadsheet className="h-5 w-5" />}
            />
            <StatCard
              label="Finished Briefs"
              value={loading ? "—" : finishedCount}
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <StatCard
              label="Completion Rate"
              value={loading ? "—" : `${completionRate}%`}
              icon={<Percent className="h-5 w-5" />}
            />
            <StatCard
              label="Brief Sources"
              value={loading ? "—" : briefSources.length}
              icon={<Tag className="h-5 w-5" />}
            />
          </section>

          {/* Breakdown Panels */}
          <section
            aria-label="Report breakdowns"
            className="grid grid-cols-1 gap-4 lg:grid-cols-3"
          >
            <BreakdownCard
              title="By Status"
              icon={<CheckCircle2 className="h-4 w-4 text-[#2563EB]" />}
              rows={statusBreakdown}
              loading={loading}
              showDot
            />
            <BreakdownCard
              title="By Brief Source"
              icon={<Tag className="h-4 w-4 text-[#2563EB]" />}
              rows={sourceBreakdown}
              loading={loading}
            />
            <BreakdownCard
              title="By Type"
              icon={<Layers className="h-4 w-4 text-[#2563EB]" />}
              rows={typeBreakdown}
              loading={loading}
            />
          </section>

          {/* Read-only Briefs Report Table */}
          <section className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-base font-semibold text-[#0F172A]">
                All Briefs ({filteredTasks.length})
              </h3>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:flex-none">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search briefs..."
                    className="h-8 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pr-2.5 pl-8 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:border-[#2563EB] focus:bg-white focus:outline-none sm:w-44"
                  />
                </div>

                <select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  aria-label="Filter by brief source"
                  className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="all">All sources</option>
                  {briefSources.map((src) => (
                    <option key={src.id} value={src.id}>
                      {src.name}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by status"
                  className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="all">All statuses</option>
                  {taskStatuses.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Mobile & Tablet Read-only Cards */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:hidden">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-32 animate-pulse rounded-xl border border-[#E2E8F0] bg-white p-4"
                  />
                ))
              ) : filteredTasks.length === 0 ? (
                <div className="col-span-full rounded-xl border border-[#E2E8F0] bg-white px-4 py-10 text-center text-sm text-[#64748B]">
                  No briefs match the current filter.
                </div>
              ) : (
                filteredTasks.map((task) => {
                  const source = task.brief_source_id
                    ? sourceMap.get(task.brief_source_id)
                    : null;
                  const type = task.type_id ? typeMap.get(task.type_id) : null;
                  const status = task.status_id
                    ? statusMap.get(task.status_id)
                    : null;

                  return (
                    <div
                      key={task.id}
                      className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xs"
                    >
                      <p className="text-sm font-semibold text-[#0F172A]">
                        {task.deliverable_name}
                      </p>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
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

                      <div className="mt-3 flex items-center justify-between border-t border-[#E2E8F0] pt-2.5 text-xs text-[#64748B]">
                        <span>Start: {task.start_date ?? "—"}</span>
                        <span>End: {task.end_date ?? "—"}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Read-only Table */}
            <div className="hidden lg:block rounded-xl border border-[#E2E8F0] bg-white shadow-xs">
              <table className="w-full table-fixed border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                    <th className="w-[28%] border-r border-[#E2E8F0] px-4 py-3">
                      Deliverable Name
                    </th>
                    <th className="w-[16%] border-r border-[#E2E8F0] px-4 py-3">
                      Brief Source
                    </th>
                    <th className="w-[15%] border-r border-[#E2E8F0] px-4 py-3">
                      Type
                    </th>
                    <th className="w-[15%] border-r border-[#E2E8F0] px-4 py-3">
                      Status
                    </th>
                    <th className="w-[13%] border-r border-[#E2E8F0] px-4 py-3">
                      Start Date
                    </th>
                    <th className="w-[13%] px-4 py-3">End Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {loading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i}>
                        {Array.from({ length: 6 }).map((__, j) => (
                          <td
                            key={j}
                            className="border-r border-[#E2E8F0] px-4 py-3 last:border-r-0"
                          >
                            <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : filteredTasks.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-sm text-[#64748B]"
                      >
                        No briefs match the current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredTasks.map((task) => {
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
                        <tr key={task.id} className="hover:bg-[#F8FAFC]/60">
                          <td className="border-r border-[#E2E8F0] px-4 py-3 font-medium text-[#0F172A]">
                            <span className="block truncate">
                              {task.deliverable_name}
                            </span>
                          </td>
                          <td className="border-r border-[#E2E8F0] px-4 py-3">
                            {source ? (
                              <span
                                className={`inline-flex max-w-full truncate rounded-md border px-2 py-0.5 text-xs font-medium ${getOptionBadgeClasses(
                                  source.color
                                )}`}
                              >
                                {source.name}
                              </span>
                            ) : (
                              <span className="text-xs text-[#64748B]">—</span>
                            )}
                          </td>
                          <td className="border-r border-[#E2E8F0] px-4 py-3">
                            {type ? (
                              <span
                                className={`inline-flex max-w-full truncate rounded-md border px-2 py-0.5 text-xs font-medium ${getOptionBadgeClasses(
                                  type.color
                                )}`}
                              >
                                {type.name}
                              </span>
                            ) : (
                              <span className="text-xs text-[#64748B]">—</span>
                            )}
                          </td>
                          <td className="border-r border-[#E2E8F0] px-4 py-3">
                            {status ? (
                              <span
                                className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-md border px-2 py-0.5 text-xs font-medium ${getOptionBadgeClasses(
                                  status.color
                                )}`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${getOptionDotClass(
                                    status.color
                                  )}`}
                                />
                                <span className="truncate">{status.name}</span>
                              </span>
                            ) : (
                              <span className="text-xs text-[#64748B]">—</span>
                            )}
                          </td>
                          <td className="border-r border-[#E2E8F0] px-4 py-3 text-xs text-[#64748B]">
                            {task.start_date ?? "—"}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748B]">
                            {task.end_date ?? "—"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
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

function BreakdownCard({
  title,
  icon,
  rows,
  loading,
  showDot = false,
}: {
  title: string;
  icon: React.ReactNode;
  rows: BreakdownRow[];
  loading: boolean;
  showDot?: boolean;
}) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
      <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
        {icon}
        <h3 className="text-sm font-semibold text-[#0F172A]">{title}</h3>
      </div>

      <div className="mt-4 space-y-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <div className="h-3.5 w-1/2 animate-pulse rounded bg-slate-200" />
              <div className="h-2 w-full animate-pulse rounded-full bg-slate-100" />
            </div>
          ))
        ) : rows.length === 0 ? (
          <p className="text-xs text-[#64748B]">No data available yet.</p>
        ) : (
          rows.map((row) => (
            <div key={row.id} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#0F172A]">
                  {showDot && (
                    <span
                      className={`h-2 w-2 rounded-full ${getOptionDotClass(
                        row.color
                      )}`}
                    />
                  )}
                  <span className="truncate">{row.label}</span>
                </span>
                <span className="text-[#64748B]">
                  {row.count} ({row.percentage}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#F8FAFC]">
                <div
                  className="h-full rounded-full bg-[#2563EB] transition-all"
                  style={{ width: `${row.percentage}%` }}
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
