"use client";

import { useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Circle,
  CircleDot,
  Clock,
  Flag,
  Layers,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import {
  formatLongDate,
  getDueState,
  type TaskItem,
  type TaskOption,
  type TaskPatch,
} from "@/lib/tasks";
import { PropertySelect } from "./PropertySelect";
import { PrioritySelect } from "./TaskBits";
import type { OptionHandlers } from "./TasksTable";

interface TaskDrawerProps extends OptionHandlers {
  task: TaskItem;
  briefSources: TaskOption[];
  taskTypes: TaskOption[];
  taskStatuses: TaskOption[];
  isDone: boolean;
  onClose: () => void;
  onUpdateTask: (taskId: string, patch: TaskPatch) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onToggleComplete: (task: TaskItem) => void;
}

function timestampLabel(ts: string | null) {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function toLocalDateTimeInput(ts: string | null): string {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalDateTimeInput(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Right-side detail panel (ClickUp-style) for viewing and editing every field of a task. */
export function TaskDrawer({
  task,
  briefSources,
  taskTypes,
  taskStatuses,
  isDone,
  onClose,
  onUpdateTask,
  onDeleteTask,
  onToggleComplete,
  onRequestCreateOption,
  onRenameOption,
  onDeleteOption,
}: TaskDrawerProps) {
  const [name, setName] = useState(task.deliverable_name);
  const [description, setDescription] = useState(task.description ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [syncedId, setSyncedId] = useState(task.id);

  if (task.id !== syncedId) {
    setSyncedId(task.id);
    setName(task.deliverable_name);
    setDescription(task.description ?? "");
    setConfirmDelete(false);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const due = getDueState(task, isDone);

  function saveName() {
    const trimmed = name.trim();
    if (!trimmed) {
      setName(task.deliverable_name);
      return;
    }
    if (trimmed !== task.deliverable_name) {
      void onUpdateTask(task.id, { deliverable_name: trimmed });
    }
  }

  function saveDescription() {
    const value = description.trim() ? description : null;
    if ((value ?? null) !== (task.description ?? null)) {
      void onUpdateTask(task.id, { description: value });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Task details">
      <button
        type="button"
        aria-label="Close details"
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/20 backdrop-blur-[1px]"
      />

      <aside className="relative flex h-full w-full max-w-xl flex-col bg-[var(--tm-surface)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--tm-e2e8f0)] px-5 py-3">
          <button
            type="button"
            onClick={() => onToggleComplete(task)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              isDone
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                : "border-[var(--tm-e2e8f0)] text-[var(--tm-334155)] hover:border-emerald-300 hover:text-emerald-700"
            }`}
          >
            {isDone ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
            {isDone ? "Completed" : "Mark complete"}
          </button>

          <div className="flex items-center gap-1">
            {confirmDelete ? (
              <>
                <span className="mr-1 text-xs text-[var(--tm-475569)]">Delete this task?</span>
                <button
                  type="button"
                  onClick={() => {
                    void onDeleteTask(task.id);
                    onClose();
                  }}
                  className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-md border border-[var(--tm-e2e8f0)] px-2.5 py-1 text-xs text-[var(--tm-475569)]"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label="Delete task"
                title="Delete task"
                className="rounded-md p-1.5 text-[var(--tm-64748b)] hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-md p-1.5 text-[var(--tm-64748b)] hover:bg-slate-100 hover:text-[var(--tm-0f172a)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          <textarea
            value={name}
            rows={2}
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.blur();
              }
            }}
            aria-label="Deliverable name"
            className="w-full resize-none rounded-lg border border-transparent px-1 py-1 text-xl leading-snug font-semibold text-[var(--tm-0f172a)] hover:border-[var(--tm-e2e8f0)] focus:border-[var(--tm-2563eb)] focus:outline-none"
          />

          {due === "overdue" && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-red-50 px-2 py-1 text-xs font-medium text-red-700">
              <Clock className="h-3.5 w-3.5" /> Past end date ({formatLongDate(task.end_date)})
            </p>
          )}

          <dl className="mt-5 grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 text-sm">
            <FieldLabel icon={CircleDot} label="Status" />
            <dd>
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
            </dd>

            <FieldLabel icon={Tag} label="Brief Source" />
            <dd>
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
            </dd>

            <FieldLabel icon={Layers} label="Type" />
            <dd>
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
            </dd>

            <FieldLabel icon={Flag} label="Priority" />
            <dd>
              <PrioritySelect
                value={task.priority}
                onChange={(priority) => void onUpdateTask(task.id, { priority })}
              />
            </dd>

            <FieldLabel icon={Calendar} label="Start Date" />
            <dd>
              <input
                type="date"
                value={task.start_date ?? ""}
                max={task.end_date ?? undefined}
                onChange={(e) => void onUpdateTask(task.id, { start_date: e.target.value || null })}
                className="rounded-md border border-transparent px-1.5 py-1 text-sm text-[var(--tm-0f172a)] hover:border-[var(--tm-e2e8f0)] focus:border-[var(--tm-2563eb)] focus:outline-none"
              />
            </dd>

            <FieldLabel icon={Calendar} label="End Date" />
            <dd>
              <input
                type="date"
                value={task.end_date ?? ""}
                min={task.start_date ?? undefined}
                onChange={(e) => void onUpdateTask(task.id, { end_date: e.target.value || null })}
                className={`rounded-md border border-transparent px-1.5 py-1 text-sm hover:border-[var(--tm-e2e8f0)] focus:border-[var(--tm-2563eb)] focus:outline-none ${
                  due === "overdue" ? "font-semibold text-red-600" : "text-[var(--tm-0f172a)]"
                }`}
              />
            </dd>

            {(isDone || task.completed_at) && (
              <>
                <FieldLabel icon={Clock} label="Completed" />
                <dd className="flex flex-wrap items-center gap-2">
                  <input
                    type="datetime-local"
                    value={toLocalDateTimeInput(task.completed_at)}
                    onChange={(e) =>
                      void onUpdateTask(task.id, {
                        completed_at: fromLocalDateTimeInput(e.target.value),
                      })
                    }
                    aria-label="Completed date and time"
                    className="rounded-md border border-transparent px-1.5 py-1 text-sm text-[var(--tm-0f172a)] hover:border-[var(--tm-e2e8f0)] focus:border-[var(--tm-2563eb)] focus:outline-none"
                  />
                  {task.completed_at && (
                    <button
                      type="button"
                      onClick={() => void onUpdateTask(task.id, { completed_at: null })}
                      className="rounded px-1.5 py-0.5 text-xs text-[var(--tm-64748b)] hover:bg-red-50 hover:text-red-600"
                    >
                      Clear
                    </button>
                  )}
                </dd>
              </>
            )}
          </dl>

          <div className="mt-6">
            <label htmlFor="task-description" className="mb-1.5 block text-xs font-semibold text-[var(--tm-0f172a)]">
              Notes / brief details
            </label>
            <textarea
              id="task-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={saveDescription}
              rows={8}
              maxLength={5000}
              placeholder="Add links, revision notes, client feedback…"
              className="w-full rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] px-3 py-2.5 text-sm text-[var(--tm-0f172a)] placeholder:text-[var(--tm-94a3b8)] focus:border-[var(--tm-2563eb)] focus:bg-[var(--tm-surface)] focus:outline-none"
            />
            <p className="mt-1 text-right text-[11px] text-[var(--tm-94a3b8)]">Saves when you click away</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 border-t border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] px-5 py-3 text-[11px] text-[var(--tm-64748b)]">
          <div>
            <p className="font-medium text-[var(--tm-94a3b8)] uppercase">Created</p>
            <p className="mt-0.5 text-[var(--tm-334155)]">{timestampLabel(task.created_at)}</p>
          </div>
          <div>
            <p className="font-medium text-[var(--tm-94a3b8)] uppercase">Updated</p>
            <p className="mt-0.5 text-[var(--tm-334155)]">{timestampLabel(task.updated_at)}</p>
          </div>
          <div>
            <p className="font-medium text-[var(--tm-94a3b8)] uppercase">Completed</p>
            <p className="mt-0.5 text-[var(--tm-334155)]">{timestampLabel(task.completed_at)}</p>
          </div>
        </div>
      </aside>
    </div>
  );
}

function FieldLabel({ icon: Icon, label }: { icon: typeof Tag; label: string }) {
  return (
    <dt className="flex items-center gap-2 text-xs font-medium text-[var(--tm-64748b)]">
      <Icon className="h-3.5 w-3.5" />
      {label}
    </dt>
  );
}
