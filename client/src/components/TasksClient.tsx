"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Columns3,
  Eye,
  EyeOff,
  List,
  Plus,
  Search,
  Table2,
  X,
} from "lucide-react";
import {
  ACTIVE_COMPANY_STORAGE_KEY,
  type Company,
} from "@/lib/companies";
import {
  addDaysISO,
  createTaskOption,
  deleteTaskOption,
  isFinishedStatus,
  PRIORITIES,
  renameTaskOption,
  sortStatuses,
  sortTasksByPosition,
  TASK_SELECT_FIELDS,
  todayISO,
  type NewTaskInput,
  type TaskItem,
  type TaskOption,
  type TaskOptionTable,
  type TaskPatch,
} from "@/lib/tasks";
import { createClient } from "@/lib/supabase/client";
import {
  fetchCompanyData,
  getCachedCompanies,
  getCachedCompanyData,
  resolveActiveCompanyId,
  setCachedCompanyData,
  type CompanyData,
} from "@/lib/companyDataCache";
import { AddCompanyModal } from "./AddCompanyModal";
import { ApplyToAllModal } from "./ApplyToAllModal";
import { DashboardShell } from "./DashboardShell";
import { TaskBoard } from "./TaskBoard";
import { NewTaskDrawer } from "./NewTaskDrawer";
import { TaskDrawer } from "./TaskDrawer";
import { TaskListView } from "./TaskListView";
import { TasksTable } from "./TasksTable";

interface TasksClientProps {
  initialCompanies: Company[];
  userId: string;
  userName?: string | null;
  userEmail?: string | null;
}

interface PendingOptionCreation {
  table: "task_types" | "task_statuses";
  propertyLabel: string;
  name: string;
  onCreated: (optionId: string) => void;
}

type ViewMode = "board" | "list" | "table";
const VIEW_STORAGE_KEY = "tasksViewMode";

const VIEWS: { id: ViewMode; label: string; icon: typeof List }[] = [
  { id: "board", label: "Board", icon: Columns3 },
  { id: "list", label: "List", icon: List },
  { id: "table", label: "Table", icon: Table2 },
];

/** My Tasks: Board (Kanban), List, and Table views over the same deliverables. */
export function TasksClient({
  initialCompanies,
  userId,
  userName,
  userEmail,
}: TasksClientProps) {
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
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [pendingOption, setPendingOption] =
    useState<PendingOptionCreation | null>(null);

  const [view, setView] = useState<ViewMode>("board");
  const [searchQuery, setSearchQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showCompleted, setShowCompleted] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // undefined = closed; null/string = open with that preset status
  const [newTaskStatusId, setNewTaskStatusId] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(VIEW_STORAGE_KEY) as ViewMode | null;
      if (stored && VIEWS.some((v) => v.id === stored)) {
        void Promise.resolve().then(() => setView(stored));
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

  function changeView(next: ViewMode) {
    setView(next);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      /* storage unavailable */
    }
  }

  const applyCompanyData = useCallback((data: CompanyData) => {
    setBriefSources(data.briefSources);
    setTaskTypes(data.taskTypes);
    setTaskStatuses(data.taskStatuses);
    setTasks(data.tasks);
  }, []);

  const loadCompanyTasks = useCallback(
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
        setErrorBanner(error);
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
    void loadCompanyTasks(resolvedId);
  }, [initialCompanies, loadCompanyTasks, router]);

  useEffect(() => {
    if (loading || !activeCompanyId) return;
    setCachedCompanyData(activeCompanyId, { briefSources, taskTypes, taskStatuses, tasks });
  }, [loading, activeCompanyId, briefSources, taskTypes, taskStatuses, tasks]);

  const activeCompany = useMemo(
    () => companies.find((c) => c.id === activeCompanyId) ?? companies[0],
    [companies, activeCompanyId]
  );

  const sortedStatuses = useMemo(() => sortStatuses(taskStatuses), [taskStatuses]);
  const statusMap = useMemo(
    () => new Map(taskStatuses.map((s) => [s.id, s])),
    [taskStatuses]
  );

  const isDoneStatus = useCallback(
    (statusId: string | null) =>
      statusId ? isFinishedStatus(statusMap.get(statusId)) : false,
    [statusMap]
  );

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (q && !t.deliverable_name.toLowerCase().includes(q) && !(t.description ?? "").toLowerCase().includes(q)) {
        return false;
      }
      if (sourceFilter !== "all" && (t.brief_source_id ?? "none") !== sourceFilter) return false;
      if (typeFilter !== "all" && (t.type_id ?? "none") !== typeFilter) return false;
      if (priorityFilter !== "all" && (t.priority ?? "none") !== priorityFilter) return false;
      if (statusFilter !== "all" && (t.status_id ?? "none") !== statusFilter) return false;
      if (!showCompleted && isDoneStatus(t.status_id)) return false;
      return true;
    });
  }, [tasks, searchQuery, sourceFilter, typeFilter, priorityFilter, statusFilter, showCompleted, isDoneStatus]);

  const summary = useMemo(() => {
    const today = todayISO();
    const weekEnd = addDaysISO(today, 7);
    let open = 0;
    let overdue = 0;
    let dueSoon = 0;
    let done = 0;
    for (const t of tasks) {
      if (isDoneStatus(t.status_id)) {
        done++;
        continue;
      }
      open++;
      if (t.end_date && t.end_date < today) overdue++;
      else if (t.end_date && t.end_date <= weekEnd) dueSoon++;
    }
    return { open, overdue, dueSoon, done };
  }, [tasks, isDoneStatus]);

  const filtersActive =
    searchQuery.trim() !== "" ||
    sourceFilter !== "all" ||
    typeFilter !== "all" ||
    priorityFilter !== "all" ||
    statusFilter !== "all" ||
    !showCompleted;

  function clearFilters() {
    setSearchQuery("");
    setSourceFilter("all");
    setTypeFilter("all");
    setPriorityFilter("all");
    setStatusFilter("all");
    setShowCompleted(true);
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
    setSelectedTaskId(null);
    setActiveCompanyId(companyId);
    localStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, companyId);
    void loadCompanyTasks(companyId);
  }

  function handleCompanyAdded(newCompany: Company) {
    setCompanies((prev) => [...prev, newCompany]);
    setActiveCompanyId(newCompany.id);
    localStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, newCompany.id);
    setTasks([]);
    setBriefSources([]);
    setTaskTypes([]);
    setTaskStatuses([]);
    setSelectedTaskId(null);
    setLoading(false);
  }

  function getOptionSetter(table: TaskOptionTable) {
    if (table === "brief_sources") return { list: briefSources, setList: setBriefSources };
    if (table === "task_types") return { list: taskTypes, setList: setTaskTypes };
    return { list: taskStatuses, setList: setTaskStatuses };
  }

  function nextStatusPosition() {
    return taskStatuses.reduce((max, s) => Math.max(max, s.position ?? 0), -1) + 1;
  }

  async function handleRequestCreateOption(
    table: TaskOptionTable,
    name: string,
    onCreated: (optionId: string) => void
  ) {
    if (!activeCompany) return;

    if (table === "brief_sources") {
      const supabase = createClient();
      const { data, error } = await createTaskOption(
        supabase,
        "brief_sources",
        activeCompany.id,
        userId,
        name,
        briefSources.length
      );
      if (error || !data) {
        setErrorBanner(error ?? "Unable to create brief source.");
        return;
      }
      setBriefSources((prev) =>
        prev.some((s) => s.id === data.id)
          ? prev
          : [...prev, data].sort((a, b) => a.name.localeCompare(b.name))
      );
      onCreated(data.id);
      return;
    }

    setPendingOption({
      table,
      propertyLabel: table === "task_types" ? "Type" : "Status",
      name,
      onCreated,
    });
  }

  async function handleConfirmApplyToAll(applyToAll: boolean) {
    if (!pendingOption || !activeCompany) return;
    const { table, name, onCreated } = pendingOption;
    const { list, setList } = getOptionSetter(table);

    const supabase = createClient();
    const { data, error } = await createTaskOption(
      supabase,
      table,
      activeCompany.id,
      userId,
      name,
      list.length,
      table === "task_statuses" ? { position: nextStatusPosition() } : {}
    );

    if (error || !data) {
      setErrorBanner(error ?? "Unable to create option.");
      setPendingOption(null);
      return;
    }

    setList((prev) =>
      prev.some((o) => o.id === data.id)
        ? prev
        : [...prev, data].sort((a, b) => a.name.localeCompare(b.name))
    );

    if (applyToAll) {
      const field = table === "task_types" ? "type_id" : "status_id";
      setTasks((prev) => prev.map((t) => ({ ...t, [field]: data.id })));
      const { error: bulkError } = await supabase
        .from("tasks")
        .update({ [field]: data.id })
        .eq("company_id", activeCompany.id);

      if (bulkError) setErrorBanner(bulkError.message);
      else if (table === "task_statuses") void loadCompanyTasks(activeCompany.id);
    }

    onCreated(data.id);
    setPendingOption(null);
  }

  async function handleRenameOption(
    table: TaskOptionTable,
    optionId: string,
    newName: string
  ): Promise<boolean> {
    if (!activeCompany) return false;
    const { setList } = getOptionSetter(table);
    const supabase = createClient();

    const { data, error } = await renameTaskOption(
      supabase,
      table,
      optionId,
      activeCompany.id,
      newName
    );

    if (error || !data) {
      setErrorBanner(error ?? "Unable to rename option.");
      return false;
    }

    setErrorBanner(null);
    setList((prev) =>
      prev
        .map((o) => (o.id === optionId ? { ...o, ...data } : o))
        .sort((a, b) => a.name.localeCompare(b.name))
    );
    return true;
  }

  async function handleDeleteOption(
    table: TaskOptionTable,
    optionId: string
  ): Promise<boolean> {
    const { setList } = getOptionSetter(table);
    const supabase = createClient();
    const { error } = await deleteTaskOption(supabase, table, optionId);

    if (error) {
      setErrorBanner(error);
      return false;
    }

    setErrorBanner(null);
    setList((prev) => prev.filter((o) => o.id !== optionId));

    const field =
      table === "brief_sources"
        ? "brief_source_id"
        : table === "task_types"
          ? "type_id"
          : "status_id";

    setTasks((prev) =>
      prev.map((t) => (t[field] === optionId ? { ...t, [field]: null } : t))
    );
    return true;
  }

  async function handleCreateStatus(name: string) {
    if (!activeCompany) return;
    const supabase = createClient();
    const { data, error } = await createTaskOption(
      supabase,
      "task_statuses",
      activeCompany.id,
      userId,
      name,
      taskStatuses.length,
      { position: nextStatusPosition() }
    );
    if (error || !data) {
      setErrorBanner(error ?? "Unable to create status.");
      return;
    }
    setErrorBanner(null);
    setTaskStatuses((prev) => (prev.some((s) => s.id === data.id) ? prev : [...prev, data]));
  }

  async function handleUpdateStatus(
    statusId: string,
    patch: Partial<Pick<TaskOption, "is_complete" | "color">>
  ) {
    setTaskStatuses((prev) => prev.map((s) => (s.id === statusId ? { ...s, ...patch } : s)));
    const supabase = createClient();
    const { error } = await supabase.from("task_statuses").update(patch).eq("id", statusId);
    if (error) {
      setErrorBanner(error.message);
      if (activeCompany) void loadCompanyTasks(activeCompany.id);
      return;
    }
    // completed_at on tasks is maintained by a database trigger
    if (patch.is_complete !== undefined && activeCompany) {
      void loadCompanyTasks(activeCompany.id);
    }
  }

  async function handleMoveStatus(statusId: string, direction: -1 | 1) {
    const ordered = sortStatuses(taskStatuses);
    const index = ordered.findIndex((s) => s.id === statusId);
    await handleReorderStatus(statusId, index + direction);
  }

  /** Move a status column to a new index (drag-and-drop or ← → menu) and save the order. */
  async function handleReorderStatus(statusId: string, toIndex: number) {
    const ordered = sortStatuses(taskStatuses);
    const index = ordered.findIndex((s) => s.id === statusId);
    if (index < 0 || toIndex < 0 || toIndex >= ordered.length || toIndex === index) return;

    const reordered = [...ordered];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(toIndex, 0, moved);
    const withPositions = reordered.map((s, i) => ({ ...s, position: i }));
    const changed = withPositions.filter(
      (s) => ordered.find((o) => o.id === s.id)?.position !== s.position
    );

    setTaskStatuses(withPositions);
    const supabase = createClient();
    const results = await Promise.all(
      changed.map((s) =>
        supabase.from("task_statuses").update({ position: s.position }).eq("id", s.id)
      )
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      setErrorBanner(failed.error.message);
      if (activeCompany) void loadCompanyTasks(activeCompany.id);
    }
  }

  async function handleCreateTask(input: NewTaskInput): Promise<TaskItem | null> {
    if (!activeCompany) return null;
    const supabase = createClient();
    const minPosition = tasks.reduce(
      (min, t) => (t.position != null && t.position < min ? t.position : min),
      1024
    );
    const { data, error } = await supabase
      .from("tasks")
      .insert({
        company_id: activeCompany.id,
        owner_user_id: userId,
        ...input,
        position: input.position ?? minPosition - 1024,
      })
      .select(TASK_SELECT_FIELDS)
      .single();

    if (error || !data) {
      setErrorBanner(error?.message ?? "Unable to create task.");
      return null;
    }

    setErrorBanner(null);
    const created = data as unknown as TaskItem;
    setTasks((prev) => [created, ...prev]);
    return created;
  }

  async function handleUpdateTask(taskId: string, patch: TaskPatch) {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...patch } : t)));

    const supabase = createClient();
    const { data, error } = await supabase
      .from("tasks")
      .update(patch)
      .eq("id", taskId)
      .select(TASK_SELECT_FIELDS)
      .single();

    if (error) {
      setErrorBanner(error.message);
      if (activeCompany) void loadCompanyTasks(activeCompany.id);
      return;
    }
    if (data) {
      const fresh = data as unknown as TaskItem;
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...fresh } : t)));
    }
  }

  async function handleDeleteTask(taskId: string) {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    if (selectedTaskId === taskId) setSelectedTaskId(null);
    const supabase = createClient();
    const { error } = await supabase.from("tasks").delete().eq("id", taskId);
    if (error) {
      setErrorBanner(error.message);
      if (activeCompany) void loadCompanyTasks(activeCompany.id);
    }
  }

  async function handleToggleComplete(task: TaskItem) {
    const ordered = sortStatuses(taskStatuses);
    if (isDoneStatus(task.status_id)) {
      const firstOpen = ordered.find((s) => !isFinishedStatus(s));
      await handleUpdateTask(task.id, { status_id: firstOpen?.id ?? null });
      return;
    }

    let doneStatus = ordered.find((s) => isFinishedStatus(s));
    if (!doneStatus && activeCompany) {
      const supabase = createClient();
      const { data, error } = await createTaskOption(
        supabase,
        "task_statuses",
        activeCompany.id,
        userId,
        "Done",
        taskStatuses.length,
        { position: nextStatusPosition(), is_complete: true, color: "emerald" }
      );
      if (error || !data) {
        setErrorBanner(error ?? "Unable to create a Done status.");
        return;
      }
      doneStatus = data;
      setTaskStatuses((prev) => [...prev, data]);
    }
    if (doneStatus) await handleUpdateTask(task.id, { status_id: doneStatus.id });
  }

  function openNewTask(statusId?: string | null) {
    if (statusId !== undefined) {
      setNewTaskStatusId(statusId);
      return;
    }
    const firstOpen = sortStatuses(taskStatuses).find((st) => !isFinishedStatus(st));
    setNewTaskStatusId(firstOpen?.id ?? null);
  }

  async function createFromPanel(input: NewTaskInput): Promise<boolean> {
    const sameStatus = tasks.filter((t) => t.status_id === input.status_id);
    const last = sortTasksByPosition(sameStatus).at(-1);
    const created = await handleCreateTask({
      ...input,
      position: (last?.position ?? 0) + 1024,
    });
    return Boolean(created);
  }

  const selectedTask = selectedTaskId
    ? tasks.find((t) => t.id === selectedTaskId) ?? null
    : null;

  const optionHandlers = {
    onRequestCreateOption: handleRequestCreateOption,
    onRenameOption: handleRenameOption,
    onDeleteOption: handleDeleteOption,
  };


  if (!activeCompany) return null;

  const selectClass =
    "h-8 rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-2.5 text-xs font-medium text-[var(--tm-0f172a)] focus:border-[var(--tm-2563eb)] focus:outline-none";

  const listView = (
    <TaskListView
      tasks={filteredTasks}
      briefSources={briefSources}
      taskTypes={taskTypes}
      taskStatuses={sortedStatuses}
      loading={loading}
      isDoneStatus={isDoneStatus}
      onOpenTask={setSelectedTaskId}
      onToggleComplete={(t) => void handleToggleComplete(t)}
      onNewTask={openNewTask}
    />
  );

  return (
    <>
      <DashboardShell
        title={`My Tasks · ${activeCompany.name}`}
        userName={userName}
        userEmail={userEmail}
        companies={companies}
        activeCompany={activeCompany}
        onSelectCompany={handleSelectCompany}
        onOpenAddModal={() => setAddModalOpen(true)}
      >
        <div className={`mx-auto space-y-5 ${view === "board" ? "max-w-none" : "max-w-6xl"}`}>
          {/* Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--tm-0f172a)]">My Tasks</h2>
              <p className="mt-1 text-sm text-[var(--tm-64748b)]">
                Deliverables for{" "}
                <span className="font-medium text-[var(--tm-0f172a)]">{activeCompany.name}</span>
              </p>
              {!loading && (
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <SummaryChip label="Open" value={summary.open} tone="slate" />
                  <SummaryChip
                    label="Overdue"
                    value={summary.overdue}
                    tone={summary.overdue > 0 ? "red" : "slate"}
                    icon={AlertTriangle}
                  />
                  <SummaryChip label="Due in 7 days" value={summary.dueSoon} tone="amber" icon={CalendarClock} />
                  <SummaryChip label="Completed" value={summary.done} tone="emerald" icon={CheckCircle2} />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => openNewTask()}
              className="inline-flex h-9 items-center gap-1.5 self-start rounded-lg bg-[var(--tm-2563eb)] px-3.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[var(--tm-1d4ed8)] sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              New task
            </button>
          </div>

          {errorBanner && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <span>{errorBanner}</span>
              <button type="button" onClick={() => setErrorBanner(null)} aria-label="Dismiss">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Toolbar */}
          <div className="flex flex-col gap-3 border-b border-[var(--tm-e2e8f0)] pb-3 xl:flex-row xl:items-center xl:justify-between">
            <div role="tablist" aria-label="View" className="flex items-center gap-1">
              {VIEWS.map((v) => {
                const active = view === v.id;
                return (
                  <button
                    key={v.id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => changeView(v.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                      active
                        ? "bg-[var(--tm-eff6ff)] text-[var(--tm-2563eb)]"
                        : "text-[var(--tm-64748b)] hover:bg-[var(--tm-f8fafc)] hover:text-[var(--tm-0f172a)]"
                    }`}
                  >
                    <v.icon className="h-4 w-4" />
                    {v.label}
                  </button>
                );
              })}
              <span className="ml-2 rounded-full bg-[var(--tm-f1f5f9)] px-2 py-0.5 text-xs font-medium text-[var(--tm-64748b)]">
                {filteredTasks.length}
                {filteredTasks.length !== tasks.length ? ` of ${tasks.length}` : ""}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-none">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tm-64748b)]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tasks..."
                  className="h-8 w-full rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] pr-2.5 pl-8 text-xs text-[var(--tm-0f172a)] placeholder:text-[var(--tm-64748b)] focus:border-[var(--tm-2563eb)] focus:bg-[var(--tm-surface)] focus:outline-none sm:w-44"
                />
              </div>

              <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} aria-label="Filter by brief source" className={selectClass}>
                <option value="all">All sources</option>
                {briefSources.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
                <option value="none">No source</option>
              </select>

              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filter by type" className={selectClass}>
                <option value="all">All types</option>
                {taskTypes.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
                <option value="none">No type</option>
              </select>

              {view !== "board" && (
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status" className={selectClass}>
                  <option value="all">All statuses</option>
                  {sortedStatuses.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                  <option value="none">No status</option>
                </select>
              )}

              <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} aria-label="Filter by priority" className={selectClass}>
                <option value="all">All priorities</option>
                {PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
                <option value="none">No priority</option>
              </select>

              <button
                type="button"
                onClick={() => setShowCompleted((p) => !p)}
                aria-pressed={!showCompleted}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  showCompleted
                    ? "border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] text-[var(--tm-0f172a)] hover:bg-[var(--tm-f8fafc)]"
                    : "border-[var(--tm-bfdbfe)] bg-[var(--tm-eff6ff)] text-[var(--tm-2563eb)]"
                }`}
              >
                {showCompleted ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {showCompleted ? "Completed shown" : "Completed hidden"}
              </button>

              {filtersActive && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--tm-64748b)] hover:text-[var(--tm-0f172a)]"
                >
                  <X className="h-3.5 w-3.5" /> Clear
                </button>
              )}
            </div>
          </div>

          {/* Views */}
          {view === "board" && (
            <TaskBoard
              tasks={filteredTasks}
              briefSources={briefSources}
              taskTypes={taskTypes}
              taskStatuses={sortedStatuses}
              loading={loading}
              isDoneStatus={isDoneStatus}
              onOpenTask={setSelectedTaskId}
              onNewTask={openNewTask}
              onUpdateTask={handleUpdateTask}
              onToggleComplete={(t) => void handleToggleComplete(t)}
              onCreateStatus={handleCreateStatus}
              onRenameStatus={(id, n) => handleRenameOption("task_statuses", id, n)}
              onDeleteStatus={(id) => handleDeleteOption("task_statuses", id)}
              onUpdateStatus={handleUpdateStatus}
              onMoveStatus={handleMoveStatus}
              onReorderStatus={handleReorderStatus}
            />
          )}

          {view === "list" && listView}

          {view === "table" && (
            <>
              <div className="hidden lg:block">
                <TasksTable
                  tasks={filteredTasks}
                  briefSources={briefSources}
                  taskTypes={taskTypes}
                  taskStatuses={sortedStatuses}
                  loading={loading}
                  isDoneStatus={isDoneStatus}
                  onNewTask={() => openNewTask()}
                  onUpdateTask={handleUpdateTask}
                  onDeleteTask={handleDeleteTask}
                  onOpenTask={setSelectedTaskId}
                  {...optionHandlers}
                />
              </div>
              <div className="lg:hidden">
                <p className="mb-3 text-xs text-[var(--tm-64748b)]">
                  Table view needs a wider screen — showing List view.
                </p>
                {listView}
              </div>
            </>
          )}
        </div>
      </DashboardShell>

      {selectedTask && (
        <TaskDrawer
          task={selectedTask}
          briefSources={briefSources}
          taskTypes={taskTypes}
          taskStatuses={sortedStatuses}
          isDone={isDoneStatus(selectedTask.status_id)}
          onClose={() => setSelectedTaskId(null)}
          onUpdateTask={handleUpdateTask}
          onDeleteTask={handleDeleteTask}
          onToggleComplete={(t) => void handleToggleComplete(t)}
          {...optionHandlers}
        />
      )}

      {newTaskStatusId !== undefined && (
        <NewTaskDrawer
          briefSources={briefSources}
          taskTypes={taskTypes}
          taskStatuses={sortedStatuses}
          defaultStatusId={newTaskStatusId}
          onClose={() => setNewTaskStatusId(undefined)}
          onCreate={createFromPanel}
          {...optionHandlers}
        />
      )}

      {addModalOpen && (
        <AddCompanyModal
          isOpen={addModalOpen}
          onClose={() => setAddModalOpen(false)}
          onCompanyAdded={handleCompanyAdded}
        />
      )}

      {pendingOption && (
        <ApplyToAllModal
          isOpen={Boolean(pendingOption)}
          propertyLabel={pendingOption.propertyLabel}
          optionName={pendingOption.name}
          onClose={() => setPendingOption(null)}
          onConfirm={handleConfirmApplyToAll}
        />
      )}
    </>
  );
}

function SummaryChip({
  label,
  value,
  tone,
  icon: Icon,
}: {
  label: string;
  value: number;
  tone: "slate" | "red" | "amber" | "emerald";
  icon?: typeof List;
}) {
  const tones = {
    slate: "border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] text-[var(--tm-334155)]",
    red: "border-red-200 bg-red-50 text-red-700",
    amber: "border-amber-200 bg-amber-50 text-amber-800",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${tones[tone]}`}>
      {Icon && <Icon className="h-3.5 w-3.5" />}
      <span className="tabular-nums">{value}</span>
      <span className="font-normal opacity-80">{label}</span>
    </span>
  );
}
