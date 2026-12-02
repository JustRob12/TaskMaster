"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ACTIVE_COMPANY_STORAGE_KEY,
  COMPANY_SELECT_FIELDS,
  type Company,
} from "@/lib/companies";
import {
  createTaskOption,
  deleteTaskOption,
  OPTION_SELECT_FIELDS,
  renameTaskOption,
  TASK_SELECT_FIELDS,
  type TaskItem,
  type TaskOption,
  type TaskOptionTable,
} from "@/lib/tasks";
import { createClient } from "@/lib/supabase/client";
import { AddCompanyModal } from "./AddCompanyModal";
import { ApplyToAllModal } from "./ApplyToAllModal";
import { DashboardShell } from "./DashboardShell";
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

/** Client-side Tasks page managing deliverables, Brief Sources, Types, and Statuses per company. */
export function TasksClient({
  initialCompanies,
  userId,
  userName,
  userEmail,
}: TasksClientProps) {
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
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [pendingOption, setPendingOption] =
    useState<PendingOptionCreation | null>(null);

  const loadCompanyTasks = useCallback(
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
          const typedCompanies = companiesRes.data as Company[];
          if (typedCompanies.length === 0) {
            localStorage.removeItem(ACTIVE_COMPANY_STORAGE_KEY);
            router.push("/setup-company");
            return;
          }
          setCompanies(typedCompanies);
          const exists = typedCompanies.some((c) => c.id === companyId);
          if (!exists) {
            const fallbackId = typedCompanies[0].id;
            setActiveCompanyId(fallbackId);
            localStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, fallbackId);
            return;
          }
        }

        const firstError =
          sourcesRes.error ||
          typesRes.error ||
          statusesRes.error ||
          tasksRes.error;

        if (firstError) {
          setErrorBanner(firstError.message);
        } else {
          setErrorBanner(null);
          setBriefSources((sourcesRes.data ?? []) as TaskOption[]);
          setTaskTypes((typesRes.data ?? []) as TaskOption[]);
          setTaskStatuses((statusesRes.data ?? []) as TaskOption[]);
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
    void loadCompanyTasks(resolvedId);
  }, [initialCompanies, loadCompanyTasks, router]);

  const activeCompany = useMemo(
    () => companies.find((c) => c.id === activeCompanyId) ?? companies[0],
    [companies, activeCompanyId]
  );

  function handleSelectCompany(companyId: string) {
    if (companyId === activeCompanyId) return;
    setLoading(true);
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
    setLoading(false);
  }

  function getOptionSetter(table: TaskOptionTable) {
    if (table === "brief_sources") {
      return { list: briefSources, setList: setBriefSources };
    }
    if (table === "task_types") {
      return { list: taskTypes, setList: setTaskTypes };
    }
    return { list: taskStatuses, setList: setTaskStatuses };
  }

  async function handleRequestCreateOption(
    table: TaskOptionTable,
    name: string,
    onCreated: (optionId: string) => void
  ) {
    if (!activeCompany) return;

    // Brief Source creates immediately; Type and Status ask "Apply to all?"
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
      list.length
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

      if (bulkError) {
        setErrorBanner(bulkError.message);
      }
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
        .map((o) => (o.id === optionId ? data : o))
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

  async function handleCreateTask(input: {
    deliverable_name: string;
    brief_source_id: string | null;
    type_id: string | null;
    status_id: string | null;
    start_date: string | null;
    end_date: string | null;
  }) {
    if (!activeCompany) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("tasks")
      .insert({
        company_id: activeCompany.id,
        owner_user_id: userId,
        ...input,
      })
      .select(TASK_SELECT_FIELDS)
      .single();

    if (error || !data) {
      setErrorBanner(error?.message ?? "Unable to create task.");
      return;
    }

    setErrorBanner(null);
    setTasks((prev) => [data as TaskItem, ...prev]);
  }

  async function handleUpdateTask(
    taskId: string,
    patch: Partial<
      Pick<
        TaskItem,
        | "deliverable_name"
        | "brief_source_id"
        | "type_id"
        | "status_id"
        | "start_date"
        | "end_date"
      >
    >
  ) {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, ...patch } : t))
    );

    const supabase = createClient();
    const { error } = await supabase
      .from("tasks")
      .update(patch)
      .eq("id", taskId);

    if (error) {
      setErrorBanner(error.message);
      if (activeCompany) {
        void loadCompanyTasks(activeCompany.id);
      }
    }
  }

  async function handleDeleteTask(taskId: string) {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    const supabase = createClient();
    const { error } = await supabase.from("tasks").delete().eq("id", taskId);
    if (error) {
      setErrorBanner(error.message);
      if (activeCompany) {
        void loadCompanyTasks(activeCompany.id);
      }
    }
  }

  if (!activeCompany) return null;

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
        <div className="mx-auto max-w-6xl space-y-6">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
              My Tasks
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Track deliverables, brief sources, types, status, and dates for{" "}
              <span className="font-medium text-[#0F172A]">
                {activeCompany.name}
              </span>
              .
            </p>
          </div>

          {errorBanner && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {errorBanner}
            </div>
          )}

          <TasksTable
            tasks={tasks}
            briefSources={briefSources}
            taskTypes={taskTypes}
            taskStatuses={taskStatuses}
            loading={loading}
            onCreateTask={handleCreateTask}
            onUpdateTask={handleUpdateTask}
            onDeleteTask={handleDeleteTask}
            onRequestCreateOption={handleRequestCreateOption}
            onRenameOption={handleRenameOption}
            onDeleteOption={handleDeleteOption}
          />
        </div>
      </DashboardShell>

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
