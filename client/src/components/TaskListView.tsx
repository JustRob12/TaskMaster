"use client";

import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, Circle, Plus } from "lucide-react";
import {
  formatShortDate,
  getDueState,
  getOptionDotClass,
  getStatusTint,
  sortTasksByPosition,
  type TaskItem,
  type TaskOption,
} from "@/lib/tasks";
import { OptionBadge, PriorityFlag } from "./TaskBits";

const NO_STATUS = "__none__";

interface TaskListViewProps {
  tasks: TaskItem[];
  briefSources: TaskOption[];
  taskTypes: TaskOption[];
  taskStatuses: TaskOption[]; // sorted
  loading: boolean;
  isDoneStatus: (statusId: string | null) => boolean;
  onOpenTask: (taskId: string) => void;
  onToggleComplete: (task: TaskItem) => void;
  onNewTask: (statusId: string | null) => void;
}

/** ClickUp-style list grouped by Status with collapsible sections. */
export function TaskListView({
  tasks,
  briefSources,
  taskTypes,
  taskStatuses,
  loading,
  isDoneStatus,
  onOpenTask,
  onToggleComplete,
  onNewTask,
}: TaskListViewProps) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const sourceMap = new Map(briefSources.map((s) => [s.id, s]));
  const typeMap = new Map(taskTypes.map((t) => [t.id, t]));
  const statusIds = new Set(taskStatuses.map((s) => s.id));

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-[var(--tm-e2e8f0)] p-3">
            <div className="h-4 w-32 animate-pulse rounded bg-slate-200" />
            <div className="h-9 animate-pulse rounded bg-slate-100" />
            <div className="h-9 animate-pulse rounded bg-slate-100" />
          </div>
        ))}
      </div>
    );
  }

  const groups: { id: string; status: TaskOption | null; items: TaskItem[] }[] = [];
  const none = tasks.filter((t) => !t.status_id || !statusIds.has(t.status_id));
  if (none.length > 0) groups.push({ id: NO_STATUS, status: null, items: sortTasksByPosition(none) });
  for (const s of taskStatuses) {
    groups.push({
      id: s.id,
      status: s,
      items: sortTasksByPosition(tasks.filter((t) => t.status_id === s.id)),
    });
  }

  if (tasks.length === 0 && taskStatuses.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--tm-cbd5e1)] px-4 py-12 text-center text-sm text-[var(--tm-64748b)]">
        No deliverables yet. Use <span className="font-medium text-[var(--tm-0f172a)]">+ New task</span> to add your first one.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {groups.map((g) => {
        const isCollapsed = collapsed[g.id] ?? false;
        return (
          <section key={g.id} className="rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] shadow-xs">
            <button
              type="button"
              onClick={() => setCollapsed((p) => ({ ...p, [g.id]: !isCollapsed }))}
              style={{ backgroundImage: getStatusTint(g.status?.color ?? "slate", 0.16, 0.05) }}
              className={`flex w-full items-center gap-2 px-3 py-2.5 text-left transition-opacity hover:opacity-90 ${
                isCollapsed ? "rounded-xl" : "rounded-t-xl"
              }`}
              aria-expanded={!isCollapsed}
            >
              {isCollapsed ? (
                <ChevronRight className="h-4 w-4 text-[var(--tm-64748b)]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[var(--tm-64748b)]" />
              )}
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  g.status ? getOptionDotClass(g.status.color) : "bg-slate-400"
                }`}
              />
              <span className="text-xs font-semibold tracking-wide text-[var(--tm-0f172a)] uppercase">
                {g.status?.name ?? "No Status"}
              </span>
              <span className="text-xs text-[var(--tm-64748b)]">{g.items.length}</span>
            </button>

            {!isCollapsed && (
              <div className="border-t border-[var(--tm-e2e8f0)]">
                <div className="hidden grid-cols-[minmax(0,1fr)_9rem_8rem_6rem_9rem] gap-3 border-b border-[var(--tm-f1f5f9)] px-3 py-1.5 text-[11px] font-medium text-[var(--tm-94a3b8)] md:grid">
                  <span className="pl-7">Deliverable</span>
                  <span>Brief Source</span>
                  <span>Type</span>
                  <span>Priority</span>
                  <span>Start → End</span>
                </div>

                <ul className="divide-y divide-[var(--tm-f1f5f9)]">
                  {g.items.map((task) => {
                    const done = isDoneStatus(task.status_id);
                    const due = getDueState(task, done);
                    return (
                      <li key={task.id}>
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => onOpenTask(task.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") onOpenTask(task.id);
                          }}
                          className="grid cursor-pointer grid-cols-1 gap-1.5 px-3 py-2 hover:bg-[var(--tm-f8fafc)] focus:outline-none focus-visible:bg-[var(--tm-eff6ff)] md:grid-cols-[minmax(0,1fr)_9rem_8rem_6rem_9rem] md:items-center md:gap-3"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleComplete(task);
                              }}
                              aria-label={done ? "Mark as not complete" : "Mark as complete"}
                              className="shrink-0 text-[var(--tm-94a3b8)] hover:text-emerald-600"
                            >
                              {done ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                              ) : (
                                <Circle className="h-4 w-4" />
                              )}
                            </button>
                            <span
                              className={`truncate text-sm font-medium ${
                                done ? "text-[var(--tm-64748b)] line-through decoration-slate-300" : "text-[var(--tm-0f172a)]"
                              }`}
                            >
                              {task.deliverable_name}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 pl-6.5 md:contents">
                            <span className="min-w-0 md:block">
                              <OptionBadge
                                option={task.brief_source_id ? sourceMap.get(task.brief_source_id) : null}
                                size="xs"
                              />
                            </span>
                            <span className="min-w-0 md:block">
                              <OptionBadge
                                option={task.type_id ? typeMap.get(task.type_id) : null}
                                size="xs"
                              />
                            </span>
                            <span className="md:block">
                              <PriorityFlag priority={task.priority} />
                            </span>
                            <span
                              className={`text-xs md:block ${
                                due === "overdue"
                                  ? "font-semibold text-red-600"
                                  : due === "today" || due === "soon"
                                    ? "font-medium text-amber-700"
                                    : "text-[var(--tm-64748b)]"
                              }`}
                            >
                              {task.start_date || task.end_date
                                ? `${formatShortDate(task.start_date)} → ${formatShortDate(task.end_date)}`
                                : ""}
                            </span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <button
                  type="button"
                  onClick={() => onNewTask(g.id === NO_STATUS ? null : g.id)}
                  className="flex w-full items-center gap-2 rounded-b-xl border-t border-[var(--tm-f1f5f9)] px-3 py-2 text-left text-xs font-medium text-[var(--tm-64748b)] hover:bg-[var(--tm-f8fafc)] hover:text-[var(--tm-0f172a)]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add task
                </button>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
