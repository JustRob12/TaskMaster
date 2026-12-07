"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Calendar, CircleDot, Flag, Layers, Loader2, Plus, Tag, X } from "lucide-react";
import type { NewTaskInput, TaskOption, TaskPriority } from "@/lib/tasks";
import { PropertySelect } from "./PropertySelect";
import { PrioritySelect } from "./TaskBits";
import type { OptionHandlers } from "./TasksTable";

interface NewTaskDrawerProps extends OptionHandlers {
  briefSources: TaskOption[];
  taskTypes: TaskOption[];
  taskStatuses: TaskOption[];
  defaultStatusId: string | null;
  onClose: () => void;
  onCreate: (input: NewTaskInput) => Promise<boolean>;
}

/** Side panel for creating a task with all of its details at once. */
export function NewTaskDrawer({
  briefSources,
  taskTypes,
  taskStatuses,
  defaultStatusId,
  onClose,
  onCreate,
  onRequestCreateOption,
  onRenameOption,
  onDeleteOption,
}: NewTaskDrawerProps) {
  const [name, setName] = useState("");
  const [statusId, setStatusId] = useState<string | null>(defaultStatusId);
  const [briefSourceId, setBriefSourceId] = useState<string | null>(null);
  const [typeId, setTypeId] = useState<string | null>(null);
  const [priority, setPriority] = useState<TaskPriority | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  function reset() {
    setName("");
    setBriefSourceId(null);
    setTypeId(null);
    setPriority(null);
    setStartDate("");
    setEndDate("");
    setDescription("");
    setError(null);
    nameRef.current?.focus();
  }

  async function submit(addAnother: boolean) {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Deliverable name is required.");
      nameRef.current?.focus();
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setError("End Date can't be before Start Date.");
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      const ok = await onCreate({
        deliverable_name: trimmed,
        status_id: statusId,
        brief_source_id: briefSourceId,
        type_id: typeId,
        priority,
        start_date: startDate || null,
        end_date: endDate || null,
        description: description.trim() ? description : null,
      });
      if (!ok) return;
      if (addAnother) reset();
      else onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="New task">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/20 backdrop-blur-[1px]"
      />

      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void submit(false);
        }}
        className="relative flex h-full w-full max-w-xl flex-col bg-[var(--tm-surface)] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--tm-e2e8f0)] px-5 py-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--tm-0f172a)]">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--tm-eff6ff)] text-[var(--tm-2563eb)]">
              <Plus className="h-4 w-4" />
            </span>
            New task
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1.5 text-[var(--tm-64748b)] hover:bg-slate-100 hover:text-[var(--tm-0f172a)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          <label htmlFor="new-task-name" className="sr-only">
            Deliverable name
          </label>
          <textarea
            id="new-task-name"
            ref={nameRef}
            autoFocus
            rows={2}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void submit(false);
              }
            }}
            placeholder="Deliverable name"
            className="w-full resize-none rounded-lg border border-[var(--tm-e2e8f0)] px-3 py-2 text-lg leading-snug font-semibold text-[var(--tm-0f172a)] placeholder:font-normal placeholder:text-[var(--tm-94a3b8)] focus:border-[var(--tm-2563eb)] focus:outline-none"
          />

          {error && (
            <p role="alert" className="mt-2 rounded-md bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <dl className="mt-5 grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 text-sm">
            <FieldLabel icon={CircleDot} label="Status" />
            <dd>
              <PropertySelect
                propertyLabel="Status"
                options={taskStatuses}
                selectedId={statusId}
                showDot
                onSelect={setStatusId}
                onCreateOption={(n) => onRequestCreateOption("task_statuses", n, setStatusId)}
                onRenameOption={(id, n) => onRenameOption("task_statuses", id, n)}
                onDeleteOption={(id) => onDeleteOption("task_statuses", id)}
              />
            </dd>

            <FieldLabel icon={Tag} label="Brief Source" />
            <dd>
              <PropertySelect
                propertyLabel="Brief Source"
                options={briefSources}
                selectedId={briefSourceId}
                onSelect={setBriefSourceId}
                onCreateOption={(n) => onRequestCreateOption("brief_sources", n, setBriefSourceId)}
                onRenameOption={(id, n) => onRenameOption("brief_sources", id, n)}
                onDeleteOption={(id) => onDeleteOption("brief_sources", id)}
              />
            </dd>

            <FieldLabel icon={Layers} label="Type" />
            <dd>
              <PropertySelect
                propertyLabel="Type"
                options={taskTypes}
                selectedId={typeId}
                onSelect={setTypeId}
                onCreateOption={(n) => onRequestCreateOption("task_types", n, setTypeId)}
                onRenameOption={(id, n) => onRenameOption("task_types", id, n)}
                onDeleteOption={(id) => onDeleteOption("task_types", id)}
              />
            </dd>

            <FieldLabel icon={Flag} label="Priority" />
            <dd>
              <PrioritySelect value={priority} onChange={setPriority} />
            </dd>

            <FieldLabel icon={Calendar} label="Start Date" />
            <dd>
              <input
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-md border border-[var(--tm-e2e8f0)] px-2 py-1 text-sm text-[var(--tm-0f172a)] focus:border-[var(--tm-2563eb)] focus:outline-none"
              />
            </dd>

            <FieldLabel icon={Calendar} label="End Date" />
            <dd>
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-md border border-[var(--tm-e2e8f0)] px-2 py-1 text-sm text-[var(--tm-0f172a)] focus:border-[var(--tm-2563eb)] focus:outline-none"
              />
            </dd>
          </dl>

          <div className="mt-6">
            <label htmlFor="new-task-notes" className="mb-1.5 block text-xs font-semibold text-[var(--tm-0f172a)]">
              Notes / brief details
            </label>
            <textarea
              id="new-task-notes"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={7}
              maxLength={5000}
              placeholder="Add links, revision notes, client feedback…"
              className="w-full rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] px-3 py-2.5 text-sm text-[var(--tm-0f172a)] placeholder:text-[var(--tm-94a3b8)] focus:border-[var(--tm-2563eb)] focus:bg-[var(--tm-surface)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--tm-64748b)] hover:text-[var(--tm-0f172a)]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || !name.trim()}
            onClick={() => void submit(true)}
            className="rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-3 py-2 text-sm font-medium text-[var(--tm-0f172a)] hover:bg-[var(--tm-f1f5f9)] disabled:opacity-50"
          >
            Create & add another
          </button>
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tm-2563eb)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--tm-1d4ed8)] disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Create task
          </button>
        </div>
      </form>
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
