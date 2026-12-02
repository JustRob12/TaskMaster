"use client";

import { useState, type FormEvent } from "react";
import {
  Calendar,
  CircleDot,
  FileText,
  Layers,
  Loader2,
  Plus,
  Search,
  Table2,
  Tag,
  Trash2,
} from "lucide-react";
import type { TaskItem, TaskOption, TaskOptionTable } from "@/lib/tasks";
import { PropertySelect } from "./PropertySelect";
import { TasksCardListSkeleton, TasksTableRowsSkeleton } from "./Skeletons";

interface TasksTableProps {
  tasks: TaskItem[];
  briefSources: TaskOption[];
  taskTypes: TaskOption[];
  taskStatuses: TaskOption[];
  loading: boolean;
  onCreateTask: (input: {
    deliverable_name: string;
    brief_source_id: string | null;
    type_id: string | null;
    status_id: string | null;
    start_date: string | null;
    end_date: string | null;
  }) => Promise<void>;
  onUpdateTask: (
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
  ) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onRequestCreateOption: (
    table: TaskOptionTable,
    name: string,
    onCreated: (optionId: string) => void
  ) => Promise<void> | void;
  onRenameOption: (
    table: TaskOptionTable,
    optionId: string,
    newName: string
  ) => Promise<boolean>;
  onDeleteOption: (
    table: TaskOptionTable,
    optionId: string
  ) => Promise<boolean>;
}

/** Responsive Notion-inspired 6-column deliverables view with Start Date and End Date. */
export function TasksTable({
  tasks,
  briefSources,
  taskTypes,
  taskStatuses,
  loading,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onRequestCreateOption,
  onRenameOption,
  onDeleteOption,
}: TasksTableProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isAddingRow, setIsAddingRow] = useState(false);
  const [creating, setCreating] = useState(false);

  const [draftName, setDraftName] = useState("");
  const [draftBriefSourceId, setDraftBriefSourceId] = useState<string | null>(
    null
  );
  const [draftTypeId, setDraftTypeId] = useState<string | null>(null);
  const [draftStatusId, setDraftStatusId] = useState<string | null>(null);
  const [draftStartDate, setDraftStartDate] = useState<string>("");
  const [draftEndDate, setDraftEndDate] = useState<string>("");

  const filteredTasks = tasks.filter((task) => {
    const matchesSearch = task.deliverable_name
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());
    const matchesStatus =
      statusFilter === "all" || task.status_id === statusFilter;
    return matchesSearch && matchesStatus;
  });

  async function handleQuickAddSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed || creating) return;

    setCreating(true);
    try {
      await onCreateTask({
        deliverable_name: trimmed,
        brief_source_id: draftBriefSourceId,
        type_id: draftTypeId,
        status_id: draftStatusId,
        start_date: draftStartDate || null,
        end_date: draftEndDate || null,
      });
      setDraftName("");
      setDraftBriefSourceId(null);
      setDraftTypeId(null);
      setDraftStatusId(null);
      setDraftStartDate("");
      setDraftEndDate("");
      setIsAddingRow(false);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Responsive toolbar */}
      <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="inline-flex items-center gap-1.5 border-b-2 border-[#2563EB] pb-1.5 text-sm font-medium text-[#0F172A]">
            <Table2 className="h-4 w-4 text-[#2563EB]" />
            <span>Deliverables</span>
            <span className="ml-1 rounded-full bg-[#EFF6FF] px-2 py-0.5 text-xs font-medium text-[#2563EB]">
              {filteredTasks.length}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-none">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter deliverables..."
              className="h-8 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pr-2.5 pl-8 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:border-[#2563EB] focus:bg-white focus:outline-none sm:w-48"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          >
            <option value="all">All statuses</option>
            {taskStatuses.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setIsAddingRow(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-xs font-medium text-white transition-colors hover:bg-[#1D4ED8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New</span>
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Card View (< lg) */}
      <div className="space-y-3 lg:hidden">
        {isAddingRow && (
          <form
            onSubmit={handleQuickAddSubmit}
            className="space-y-3 rounded-xl border border-[#2563EB] bg-[#EFF6FF]/30 p-4 shadow-xs"
          >
            <input
              type="text"
              autoFocus
              required
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="Type deliverable name..."
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-medium text-[#0F172A] placeholder:text-[#64748B] focus:border-[#2563EB] focus:outline-none"
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <span className="mb-1 block text-[11px] font-medium text-[#64748B]">
                  Brief Source
                </span>
                <div className="rounded-lg border border-[#E2E8F0] bg-white px-1 py-0.5">
                  <PropertySelect
                    propertyLabel="Brief Source"
                    options={briefSources}
                    selectedId={draftBriefSourceId}
                    onSelect={setDraftBriefSourceId}
                    onCreateOption={(name) =>
                      onRequestCreateOption("brief_sources", name, (id) =>
                        setDraftBriefSourceId(id)
                      )
                    }
                    onRenameOption={(id, newName) =>
                      onRenameOption("brief_sources", id, newName)
                    }
                    onDeleteOption={(id) => onDeleteOption("brief_sources", id)}
                  />
                </div>
              </div>

              <div>
                <span className="mb-1 block text-[11px] font-medium text-[#64748B]">
                  Type
                </span>
                <div className="rounded-lg border border-[#E2E8F0] bg-white px-1 py-0.5">
                  <PropertySelect
                    propertyLabel="Type"
                    options={taskTypes}
                    selectedId={draftTypeId}
                    onSelect={setDraftTypeId}
                    onCreateOption={(name) =>
                      onRequestCreateOption("task_types", name, (id) =>
                        setDraftTypeId(id)
                      )
                    }
                    onRenameOption={(id, newName) =>
                      onRenameOption("task_types", id, newName)
                    }
                    onDeleteOption={(id) => onDeleteOption("task_types", id)}
                  />
                </div>
              </div>

              <div>
                <span className="mb-1 block text-[11px] font-medium text-[#64748B]">
                  Status
                </span>
                <div className="rounded-lg border border-[#E2E8F0] bg-white px-1 py-0.5">
                  <PropertySelect
                    propertyLabel="Status"
                    options={taskStatuses}
                    selectedId={draftStatusId}
                    showDot
                    onSelect={setDraftStatusId}
                    onCreateOption={(name) =>
                      onRequestCreateOption("task_statuses", name, (id) =>
                        setDraftStatusId(id)
                      )
                    }
                    onRenameOption={(id, newName) =>
                      onRenameOption("task_statuses", id, newName)
                    }
                    onDeleteOption={(id) => onDeleteOption("task_statuses", id)}
                  />
                </div>
              </div>

              <div>
                <span className="mb-1 block text-[11px] font-medium text-[#64748B]">
                  Start Date
                </span>
                <input
                  type="date"
                  value={draftStartDate}
                  onChange={(e) => setDraftStartDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <span className="mb-1 block text-[11px] font-medium text-[#64748B]">
                  End Date
                </span>
                <input
                  type="date"
                  value={draftEndDate}
                  onChange={(e) => setDraftEndDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsAddingRow(false)}
                className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating || !draftName.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Add deliverable</span>
              </button>
            </div>
          </form>
        )}

        {loading && <TasksCardListSkeleton count={4} />}

        {!loading && filteredTasks.length === 0 && !isAddingRow && (
          <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-10 text-center text-sm text-[#64748B]">
            No deliverables yet. Tap{" "}
            <button
              type="button"
              onClick={() => setIsAddingRow(true)}
              className="font-medium text-[#2563EB] hover:underline"
            >
              + New
            </button>{" "}
            to add your first deliverable.
          </div>
        )}

        {!loading && filteredTasks.length > 0 && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                briefSources={briefSources}
                taskTypes={taskTypes}
                taskStatuses={taskStatuses}
                onUpdateTask={onUpdateTask}
                onDeleteTask={onDeleteTask}
                onRequestCreateOption={onRequestCreateOption}
                onRenameOption={onRenameOption}
                onDeleteOption={onDeleteOption}
              />
            ))}
          </div>
        )}
      </div>

      {/* Desktop Notion-style 6-Column Table View (>= lg) */}
      <div className="hidden lg:block rounded-xl border border-[#E2E8F0] bg-white shadow-xs">
        <table className="w-full table-fixed border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
              <th className="w-[26%] border-r border-[#E2E8F0] px-3 py-2.5">
                <div className="flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Deliverable Name</span>
                </div>
              </th>
              <th className="w-[16%] border-r border-[#E2E8F0] px-3 py-2.5">
                <div className="flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Brief Source</span>
                </div>
              </th>
              <th className="w-[15%] border-r border-[#E2E8F0] px-3 py-2.5">
                <div className="flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Type</span>
                </div>
              </th>
              <th className="w-[15%] border-r border-[#E2E8F0] px-3 py-2.5">
                <div className="flex items-center gap-1.5">
                  <CircleDot className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Status</span>
                </div>
              </th>
              <th className="w-[14%] border-r border-[#E2E8F0] px-3 py-2.5">
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Start Date</span>
                </div>
              </th>
              <th className="w-[14%] px-3 py-2.5">
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">End Date</span>
                </div>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#E2E8F0] text-sm">
            {loading && <TasksTableRowsSkeleton rows={5} />}

            {!loading &&
              filteredTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  briefSources={briefSources}
                  taskTypes={taskTypes}
                  taskStatuses={taskStatuses}
                  onUpdateTask={onUpdateTask}
                  onDeleteTask={onDeleteTask}
                  onRequestCreateOption={onRequestCreateOption}
                  onRenameOption={onRenameOption}
                  onDeleteOption={onDeleteOption}
                />
              ))}

            {!loading && filteredTasks.length === 0 && !isAddingRow && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-sm text-[#64748B]"
                >
                  No deliverables yet. Click{" "}
                  <button
                    type="button"
                    onClick={() => setIsAddingRow(true)}
                    className="font-medium text-[#2563EB] hover:underline"
                  >
                    + New
                  </button>{" "}
                  to add your first deliverable.
                </td>
              </tr>
            )}

            {isAddingRow ? (
              <tr className="bg-[#EFF6FF]/40">
                <td className="border-r border-[#E2E8F0] px-2 py-1.5">
                  <form id="quick-add-task-form" onSubmit={handleQuickAddSubmit}>
                    <input
                      type="text"
                      autoFocus
                      required
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder="Type deliverable name..."
                      className="w-full rounded-md border border-[#2563EB] bg-white px-2.5 py-1.5 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none"
                    />
                  </form>
                </td>
                <td className="border-r border-[#E2E8F0] px-2 py-1.5">
                  <PropertySelect
                    propertyLabel="Brief Source"
                    options={briefSources}
                    selectedId={draftBriefSourceId}
                    onSelect={setDraftBriefSourceId}
                    onCreateOption={(name) =>
                      onRequestCreateOption("brief_sources", name, (id) =>
                        setDraftBriefSourceId(id)
                      )
                    }
                    onRenameOption={(id, newName) =>
                      onRenameOption("brief_sources", id, newName)
                    }
                    onDeleteOption={(id) => onDeleteOption("brief_sources", id)}
                  />
                </td>
                <td className="border-r border-[#E2E8F0] px-2 py-1.5">
                  <PropertySelect
                    propertyLabel="Type"
                    options={taskTypes}
                    selectedId={draftTypeId}
                    onSelect={setDraftTypeId}
                    onCreateOption={(name) =>
                      onRequestCreateOption("task_types", name, (id) =>
                        setDraftTypeId(id)
                      )
                    }
                    onRenameOption={(id, newName) =>
                      onRenameOption("task_types", id, newName)
                    }
                    onDeleteOption={(id) => onDeleteOption("task_types", id)}
                  />
                </td>
                <td className="border-r border-[#E2E8F0] px-2 py-1.5">
                  <PropertySelect
                    propertyLabel="Status"
                    options={taskStatuses}
                    selectedId={draftStatusId}
                    showDot
                    onSelect={setDraftStatusId}
                    onCreateOption={(name) =>
                      onRequestCreateOption("task_statuses", name, (id) =>
                        setDraftStatusId(id)
                      )
                    }
                    onRenameOption={(id, newName) =>
                      onRenameOption("task_statuses", id, newName)
                    }
                    onDeleteOption={(id) => onDeleteOption("task_statuses", id)}
                  />
                </td>
                <td className="border-r border-[#E2E8F0] px-2 py-1.5">
                  <input
                    type="date"
                    value={draftStartDate}
                    onChange={(e) => setDraftStartDate(e.target.value)}
                    aria-label="Start Date"
                    className="w-full rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="date"
                      value={draftEndDate}
                      onChange={(e) => setDraftEndDate(e.target.value)}
                      aria-label="End Date"
                      className="min-w-0 flex-1 rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                    />
                    <button
                      type="submit"
                      form="quick-add-task-form"
                      disabled={creating || !draftName.trim()}
                      className="shrink-0 rounded-md bg-[#2563EB] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                    >
                      {creating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        "Add"
                      )}
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              <tr>
                <td colSpan={6} className="p-0">
                  <button
                    type="button"
                    onClick={() => setIsAddingRow(true)}
                    className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-xs font-medium text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New deliverable</span>
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface TaskRowProps {
  task: TaskItem;
  briefSources: TaskOption[];
  taskTypes: TaskOption[];
  taskStatuses: TaskOption[];
  onUpdateTask: TasksTableProps["onUpdateTask"];
  onDeleteTask: TasksTableProps["onDeleteTask"];
  onRequestCreateOption: TasksTableProps["onRequestCreateOption"];
  onRenameOption: TasksTableProps["onRenameOption"];
  onDeleteOption: TasksTableProps["onDeleteOption"];
}

function TaskCard({
  task,
  briefSources,
  taskTypes,
  taskStatuses,
  onUpdateTask,
  onDeleteTask,
  onRequestCreateOption,
  onRenameOption,
  onDeleteOption,
}: TaskRowProps) {
  const [name, setName] = useState(task.deliverable_name);

  function handleNameBlur() {
    const trimmed = name.trim();
    if (!trimmed) {
      setName(task.deliverable_name);
      return;
    }
    if (trimmed !== task.deliverable_name) {
      void onUpdateTask(task.id, { deliverable_name: trimmed });
    }
  }

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
      <div className="flex items-start justify-between gap-2 border-b border-[#E2E8F0] pb-3">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={handleNameBlur}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.currentTarget.blur();
            }
          }}
          className="w-full rounded-md bg-transparent px-1 py-0.5 text-sm font-semibold text-[#0F172A] focus:bg-[#F8FAFC] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
        />
        <button
          type="button"
          onClick={() => void onDeleteTask(task.id)}
          aria-label={`Delete ${task.deliverable_name}`}
          className="shrink-0 rounded-md p-1.5 text-[#64748B] hover:bg-red-50 hover:text-red-600"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <span className="mb-1 block text-[11px] font-medium text-[#64748B]">
            Brief Source
          </span>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-1 py-0.5">
            <PropertySelect
              propertyLabel="Brief Source"
              options={briefSources}
              selectedId={task.brief_source_id}
              onSelect={(brief_source_id) =>
                void onUpdateTask(task.id, { brief_source_id })
              }
              onCreateOption={(newName) =>
                onRequestCreateOption("brief_sources", newName, (id) =>
                  void onUpdateTask(task.id, { brief_source_id: id })
                )
              }
              onRenameOption={(id, newName) =>
                onRenameOption("brief_sources", id, newName)
              }
              onDeleteOption={(id) => onDeleteOption("brief_sources", id)}
            />
          </div>
        </div>

        <div>
          <span className="mb-1 block text-[11px] font-medium text-[#64748B]">
            Type
          </span>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-1 py-0.5">
            <PropertySelect
              propertyLabel="Type"
              options={taskTypes}
              selectedId={task.type_id}
              onSelect={(type_id) => void onUpdateTask(task.id, { type_id })}
              onCreateOption={(newName) =>
                onRequestCreateOption("task_types", newName, (id) =>
                  void onUpdateTask(task.id, { type_id: id })
                )
              }
              onRenameOption={(id, newName) =>
                onRenameOption("task_types", id, newName)
              }
              onDeleteOption={(id) => onDeleteOption("task_types", id)}
            />
          </div>
        </div>

        <div className="sm:col-span-2">
          <span className="mb-1 block text-[11px] font-medium text-[#64748B]">
            Status
          </span>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-1 py-0.5">
            <PropertySelect
              propertyLabel="Status"
              options={taskStatuses}
              selectedId={task.status_id}
              showDot
              onSelect={(status_id) =>
                void onUpdateTask(task.id, { status_id })
              }
              onCreateOption={(newName) =>
                onRequestCreateOption("task_statuses", newName, (id) =>
                  void onUpdateTask(task.id, { status_id: id })
                )
              }
              onRenameOption={(id, newName) =>
                onRenameOption("task_statuses", id, newName)
              }
              onDeleteOption={(id) => onDeleteOption("task_statuses", id)}
            />
          </div>
        </div>

        <div>
          <span className="mb-1 block text-[11px] font-medium text-[#64748B]">
            Start Date
          </span>
          <input
            type="date"
            value={task.start_date ?? ""}
            onChange={(e) =>
              void onUpdateTask(task.id, { start_date: e.target.value || null })
            }
            className="h-8 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <span className="mb-1 block text-[11px] font-medium text-[#64748B]">
            End Date
          </span>
          <input
            type="date"
            value={task.end_date ?? ""}
            onChange={(e) =>
              void onUpdateTask(task.id, { end_date: e.target.value || null })
            }
            className="h-8 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}

function TaskRow({
  task,
  briefSources,
  taskTypes,
  taskStatuses,
  onUpdateTask,
  onDeleteTask,
  onRequestCreateOption,
  onRenameOption,
  onDeleteOption,
}: TaskRowProps) {
  const [name, setName] = useState(task.deliverable_name);

  function handleNameBlur() {
    const trimmed = name.trim();
    if (!trimmed) {
      setName(task.deliverable_name);
      return;
    }
    if (trimmed !== task.deliverable_name) {
      void onUpdateTask(task.id, { deliverable_name: trimmed });
    }
  }

  return (
    <tr className="group transition-colors hover:bg-[#F8FAFC]">
      <td className="border-r border-[#E2E8F0] px-2 py-1.5">
        <div className="flex items-center justify-between gap-1">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={handleNameBlur}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.currentTarget.blur();
              }
            }}
            className="min-w-0 flex-1 rounded-md bg-transparent px-2 py-1 font-medium text-[#0F172A] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
          />
          <button
            type="button"
            onClick={() => void onDeleteTask(task.id)}
            aria-label={`Delete ${task.deliverable_name}`}
            className="shrink-0 rounded-md p-1 text-[#64748B] opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </td>

      <td className="border-r border-[#E2E8F0] px-2 py-1.5">
        <PropertySelect
          propertyLabel="Brief Source"
          options={briefSources}
          selectedId={task.brief_source_id}
          onSelect={(brief_source_id) =>
            void onUpdateTask(task.id, { brief_source_id })
          }
          onCreateOption={(newName) =>
            onRequestCreateOption("brief_sources", newName, (id) =>
              void onUpdateTask(task.id, { brief_source_id: id })
            )
          }
          onRenameOption={(id, newName) =>
            onRenameOption("brief_sources", id, newName)
          }
          onDeleteOption={(id) => onDeleteOption("brief_sources", id)}
        />
      </td>

      <td className="border-r border-[#E2E8F0] px-2 py-1.5">
        <PropertySelect
          propertyLabel="Type"
          options={taskTypes}
          selectedId={task.type_id}
          onSelect={(type_id) => void onUpdateTask(task.id, { type_id })}
          onCreateOption={(newName) =>
            onRequestCreateOption("task_types", newName, (id) =>
              void onUpdateTask(task.id, { type_id: id })
            )
          }
          onRenameOption={(id, newName) =>
            onRenameOption("task_types", id, newName)
          }
          onDeleteOption={(id) => onDeleteOption("task_types", id)}
        />
      </td>

      <td className="border-r border-[#E2E8F0] px-2 py-1.5">
        <PropertySelect
          propertyLabel="Status"
          options={taskStatuses}
          selectedId={task.status_id}
          showDot
          onSelect={(status_id) => void onUpdateTask(task.id, { status_id })}
          onCreateOption={(newName) =>
            onRequestCreateOption("task_statuses", newName, (id) =>
              void onUpdateTask(task.id, { status_id: id })
            )
          }
          onRenameOption={(id, newName) =>
            onRenameOption("task_statuses", id, newName)
          }
          onDeleteOption={(id) => onDeleteOption("task_statuses", id)}
        />
      </td>

      <td className="border-r border-[#E2E8F0] px-2 py-1.5">
        <input
          type="date"
          value={task.start_date ?? ""}
          onChange={(e) =>
            void onUpdateTask(task.id, { start_date: e.target.value || null })
          }
          aria-label="Start Date"
          className="w-full rounded-md bg-transparent px-1.5 py-1 text-xs text-[#0F172A] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
        />
      </td>

      <td className="px-2 py-1.5">
        <input
          type="date"
          value={task.end_date ?? ""}
          onChange={(e) =>
            void onUpdateTask(task.id, { end_date: e.target.value || null })
          }
          aria-label="End Date"
          className="w-full rounded-md bg-transparent px-1.5 py-1 text-xs text-[#0F172A] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
        />
      </td>
    </tr>
  );
}
