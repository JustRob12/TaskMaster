"use client";

import { useState } from "react";
import {
  Calendar,
  CircleDot,
  FileText,
  Flag,
  Layers,
  Maximize2,
  Plus,
  Tag,
  Trash2,
} from "lucide-react";
import {
  getDueState,
  type TaskItem,
  type TaskOption,
  type TaskOptionTable,
  type TaskPatch,
} from "@/lib/tasks";
import { PropertySelect } from "./PropertySelect";
import { TasksTableRowsSkeleton } from "./Skeletons";
import { PrioritySelect } from "./TaskBits";

export interface OptionHandlers {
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
  onDeleteOption: (table: TaskOptionTable, optionId: string) => Promise<boolean>;
}

interface TasksTableProps extends OptionHandlers {
  tasks: TaskItem[];
  briefSources: TaskOption[];
  taskTypes: TaskOption[];
  taskStatuses: TaskOption[];
  loading: boolean;
  isDoneStatus: (statusId: string | null) => boolean;
  onNewTask: () => void;
  onUpdateTask: (taskId: string, patch: TaskPatch) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onOpenTask: (taskId: string) => void;
}

/** Desktop spreadsheet-style view: every field editable inline. */
export function TasksTable({
  tasks,
  briefSources,
  taskTypes,
  taskStatuses,
  loading,
  isDoneStatus,
  onNewTask,
  onUpdateTask,
  onDeleteTask,
  onOpenTask,
  onRequestCreateOption,
  onRenameOption,
  onDeleteOption,
}: TasksTableProps) {
  const handlers = { onRequestCreateOption, onRenameOption, onDeleteOption };

  const headers = [
    { label: "Deliverable Name", icon: FileText, w: "w-[24%]" },
    { label: "Brief Source", icon: Tag, w: "w-[13%]" },
    { label: "Type", icon: Layers, w: "w-[12%]" },
    { label: "Status", icon: CircleDot, w: "w-[13%]" },
    { label: "Priority", icon: Flag, w: "w-[11%]" },
    { label: "Start Date", icon: Calendar, w: "w-[13.5%]" },
    { label: "End Date", icon: Calendar, w: "w-[13.5%]" },
  ];

  return (
    <div className="rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] shadow-xs">
      <table className="w-full table-fixed border-collapse text-left">
        <thead>
          <tr className="border-b border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] text-xs font-medium text-[var(--tm-64748b)]">
            {headers.map((h, i) => (
              <th
                key={h.label}
                className={`${h.w} px-3 py-2.5 ${
                  i < headers.length - 1 ? "border-r border-[var(--tm-e2e8f0)]" : ""
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <h.icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{h.label}</span>
                </div>
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-[var(--tm-e2e8f0)] text-sm">
          {loading && <TasksTableRowsSkeleton rows={5} />}

          {!loading &&
            tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                briefSources={briefSources}
                taskTypes={taskTypes}
                taskStatuses={taskStatuses}
                isDone={isDoneStatus(task.status_id)}
                onUpdateTask={onUpdateTask}
                onDeleteTask={onDeleteTask}
                onOpenTask={onOpenTask}
                {...handlers}
              />
            ))}

          {!loading && tasks.length === 0 && (
            <tr>
              <td colSpan={7} className="px-4 py-10 text-center text-sm text-[var(--tm-64748b)]">
                No deliverables match. Click{" "}
                <button type="button" onClick={onNewTask} className="font-medium text-[var(--tm-2563eb)] hover:underline">
                  + New deliverable
                </button>{" "}
                to add one.
              </td>
            </tr>
          )}

          <tr>
            <td colSpan={7} className="p-0">
              <button
                type="button"
                onClick={onNewTask}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-xs font-medium text-[var(--tm-64748b)] transition-colors hover:bg-[var(--tm-f8fafc)] hover:text-[var(--tm-0f172a)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New deliverable</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

interface TaskRowProps extends OptionHandlers {
  task: TaskItem;
  briefSources: TaskOption[];
  taskTypes: TaskOption[];
  taskStatuses: TaskOption[];
  isDone: boolean;
  onUpdateTask: (taskId: string, patch: TaskPatch) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onOpenTask: (taskId: string) => void;
}

function TaskRow({
  task,
  briefSources,
  taskTypes,
  taskStatuses,
  isDone,
  onUpdateTask,
  onDeleteTask,
  onOpenTask,
  onRequestCreateOption,
  onRenameOption,
  onDeleteOption,
}: TaskRowProps) {
  const [name, setName] = useState(task.deliverable_name);
  const [lastSynced, setLastSynced] = useState(task.deliverable_name);
  if (task.deliverable_name !== lastSynced) {
    setLastSynced(task.deliverable_name);
    setName(task.deliverable_name);
  }
  const overdue = getDueState(task, isDone) === "overdue";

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
    <tr className="group transition-colors hover:bg-[var(--tm-f8fafc)]">
      <td className="border-r border-[var(--tm-e2e8f0)] px-2 py-1.5">
        <div className="flex items-center justify-between gap-1">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={handleNameBlur}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            className={`min-w-0 flex-1 rounded-md bg-transparent px-2 py-1 font-medium focus:bg-[var(--tm-surface)] focus:outline-none focus:ring-1 focus:ring-[var(--tm-2563eb)] ${
              isDone ? "text-[var(--tm-64748b)] line-through decoration-slate-300" : "text-[var(--tm-0f172a)]"
            }`}
          />
          <button
            type="button"
            onClick={() => onOpenTask(task.id)}
            aria-label={`Open ${task.deliverable_name}`}
            title="Open details"
            className="shrink-0 rounded-md p-1 text-[var(--tm-64748b)] opacity-0 transition-opacity hover:bg-[var(--tm-eff6ff)] hover:text-[var(--tm-2563eb)] group-hover:opacity-100 focus:opacity-100"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void onDeleteTask(task.id)}
            aria-label={`Delete ${task.deliverable_name}`}
            title="Delete"
            className="shrink-0 rounded-md p-1 text-[var(--tm-64748b)] opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 focus:opacity-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </td>

      <td className="border-r border-[var(--tm-e2e8f0)] px-2 py-1.5">
        <PropertySelect
          propertyLabel="Brief Source"
          options={briefSources}
          selectedId={task.brief_source_id}
          onSelect={(brief_source_id) => void onUpdateTask(task.id, { brief_source_id })}
          onCreateOption={(n) =>
            onRequestCreateOption("brief_sources", n, (id) =>
              void onUpdateTask(task.id, { brief_source_id: id })
            )
          }
          onRenameOption={(id, n) => onRenameOption("brief_sources", id, n)}
          onDeleteOption={(id) => onDeleteOption("brief_sources", id)}
        />
      </td>

      <td className="border-r border-[var(--tm-e2e8f0)] px-2 py-1.5">
        <PropertySelect
          propertyLabel="Type"
          options={taskTypes}
          selectedId={task.type_id}
          onSelect={(type_id) => void onUpdateTask(task.id, { type_id })}
          onCreateOption={(n) =>
            onRequestCreateOption("task_types", n, (id) =>
              void onUpdateTask(task.id, { type_id: id })
            )
          }
          onRenameOption={(id, n) => onRenameOption("task_types", id, n)}
          onDeleteOption={(id) => onDeleteOption("task_types", id)}
        />
      </td>

      <td className="border-r border-[var(--tm-e2e8f0)] px-2 py-1.5">
        <PropertySelect
          propertyLabel="Status"
          options={taskStatuses}
          selectedId={task.status_id}
          showDot
          onSelect={(status_id) => void onUpdateTask(task.id, { status_id })}
          onCreateOption={(n) =>
            onRequestCreateOption("task_statuses", n, (id) =>
              void onUpdateTask(task.id, { status_id: id })
            )
          }
          onRenameOption={(id, n) => onRenameOption("task_statuses", id, n)}
          onDeleteOption={(id) => onDeleteOption("task_statuses", id)}
        />
      </td>

      <td className="border-r border-[var(--tm-e2e8f0)] px-2 py-1.5">
        <PrioritySelect
          value={task.priority}
          onChange={(priority) => void onUpdateTask(task.id, { priority })}
        />
      </td>

      <td className="border-r border-[var(--tm-e2e8f0)] px-2 py-1.5">
        <input
          type="date"
          value={task.start_date ?? ""}
          max={task.end_date ?? undefined}
          onChange={(e) => void onUpdateTask(task.id, { start_date: e.target.value || null })}
          aria-label="Start Date"
          className="w-full rounded-md bg-transparent px-1.5 py-1 text-xs text-[var(--tm-0f172a)] focus:bg-[var(--tm-surface)] focus:outline-none focus:ring-1 focus:ring-[var(--tm-2563eb)]"
        />
      </td>

      <td className="px-2 py-1.5">
        <input
          type="date"
          value={task.end_date ?? ""}
          min={task.start_date ?? undefined}
          onChange={(e) => void onUpdateTask(task.id, { end_date: e.target.value || null })}
          aria-label="End Date"
          title={overdue ? "Past end date" : undefined}
          className={`w-full rounded-md bg-transparent px-1.5 py-1 text-xs focus:bg-[var(--tm-surface)] focus:outline-none focus:ring-1 focus:ring-[var(--tm-2563eb)] ${
            overdue ? "font-semibold text-red-600" : "text-[var(--tm-0f172a)]"
          }`}
        />
      </td>
    </tr>
  );
}
