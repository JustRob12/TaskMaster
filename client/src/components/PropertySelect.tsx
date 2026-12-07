"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  getOptionBadgeClasses,
  getOptionDotClass,
  type TaskOption,
} from "@/lib/tasks";

interface PropertySelectProps {
  propertyLabel: string;
  options: TaskOption[];
  selectedId: string | null;
  showDot?: boolean;
  onSelect: (optionId: string | null) => void;
  onCreateOption: (name: string) => Promise<void> | void;
  onRenameOption: (optionId: string, newName: string) => Promise<boolean>;
  onDeleteOption: (optionId: string) => Promise<boolean>;
}

/** Notion-style dropdown with explicit Add, Edit, and Delete controls for Brief Source, Type, and Status. */
export function PropertySelect({
  propertyLabel,
  options,
  selectedId,
  showDot = false,
  onSelect,
  onCreateOption,
  onRenameOption,
  onDeleteOption,
}: PropertySelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setQuery("");
        setEditingId(null);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (editingId) {
          setEditingId(null);
        } else {
          setOpen(false);
          setQuery("");
        }
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, editingId]);

  const selected = options.find((o) => o.id === selectedId) ?? null;
  const trimmedQuery = query.trim();
  const filtered = options.filter((o) =>
    o.name.toLowerCase().includes(trimmedQuery.toLowerCase())
  );
  const exactMatch = options.some(
    (o) => o.name.trim().toLowerCase() === trimmedQuery.toLowerCase()
  );

  async function handleCreate() {
    if (!trimmedQuery) {
      inputRef.current?.focus();
      return;
    }
    if (exactMatch || creating) return;
    setCreating(true);
    try {
      setOpen(false);
      setQuery("");
      await onCreateOption(trimmedQuery);
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveRename(optionId: string) {
    const trimmed = editValue.trim();
    if (!trimmed || savingEdit) return;
    setSavingEdit(true);
    try {
      const ok = await onRenameOption(optionId, trimmed);
      if (ok) {
        setEditingId(null);
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(optionId: string) {
    if (deletingId) return;
    setDeletingId(optionId);
    try {
      await onDeleteOption(optionId);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="group flex w-full items-center justify-between gap-1.5 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-slate-100/80"
      >
        {selected ? (
          <span
            className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-md border px-2 py-0.5 text-xs font-medium ${getOptionBadgeClasses(
              selected.color
            )}`}
          >
            {showDot && (
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${getOptionDotClass(
                  selected.color
                )}`}
              />
            )}
            <span className="truncate">{selected.name}</span>
          </span>
        ) : (
          <span className="text-xs text-[var(--tm-64748b)] group-hover:text-[var(--tm-0f172a)]">
            Empty
          </span>
        )}
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--tm-64748b)] opacity-0 transition-opacity group-hover:opacity-100" />
      </button>

      {open && (
        <div className="absolute left-0 z-50 mt-1 w-72 rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-2 shadow-lg">
          {/* Search + explicit Add button */}
          <div className="flex items-center gap-1.5 border-b border-[var(--tm-e2e8f0)] pb-2">
            <input
              ref={inputRef}
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && trimmedQuery && !exactMatch) {
                  e.preventDefault();
                  void handleCreate();
                }
              }}
              placeholder={`Add or search ${propertyLabel.toLowerCase()}...`}
              className="min-w-0 flex-1 rounded-md border border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] px-2.5 py-1.5 text-xs text-[var(--tm-0f172a)] placeholder:text-[var(--tm-64748b)] focus:border-[var(--tm-2563eb)] focus:bg-[var(--tm-surface)] focus:outline-none"
            />
            <button
              type="button"
              disabled={creating || (Boolean(trimmedQuery) && exactMatch)}
              onClick={() => void handleCreate()}
              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--tm-2563eb)] px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[var(--tm-1d4ed8)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>Add</span>
            </button>
          </div>

          <div className="mt-1.5 max-h-52 space-y-0.5 overflow-y-auto">
            {filtered.map((option) => {
              const isSelected = option.id === selectedId;
              const isEditing = editingId === option.id;
              const isDeleting = deletingId === option.id;

              if (isEditing) {
                return (
                  <div
                    key={option.id}
                    className="flex items-center gap-1 rounded-lg bg-[var(--tm-f8fafc)] px-1.5 py-1"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleSaveRename(option.id);
                        } else if (e.key === "Escape") {
                          setEditingId(null);
                        }
                      }}
                      className="min-w-0 flex-1 rounded border border-[var(--tm-2563eb)] bg-[var(--tm-surface)] px-2 py-1 text-xs text-[var(--tm-0f172a)] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={() => void handleSaveRename(option.id)}
                      aria-label="Save name"
                      className="rounded p-1 text-[var(--tm-2563eb)] hover:bg-[var(--tm-eff6ff)]"
                    >
                      {savingEdit ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Cancel edit"
                      className="rounded p-1 text-[var(--tm-64748b)] hover:bg-slate-200"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={option.id}
                  className="flex items-center justify-between gap-1 rounded-lg px-1.5 py-1 transition-colors hover:bg-[var(--tm-f8fafc)]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(option.id);
                      setOpen(false);
                      setQuery("");
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs"
                  >
                    <span
                      className={`inline-flex items-center gap-1.5 truncate rounded-md border px-2 py-0.5 font-medium ${getOptionBadgeClasses(
                        option.color
                      )}`}
                    >
                      {showDot && (
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${getOptionDotClass(
                            option.color
                          )}`}
                        />
                      )}
                      <span className="truncate">{option.name}</span>
                    </span>
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[var(--tm-2563eb)]" />
                    )}
                  </button>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingId(option.id);
                        setEditValue(option.name);
                      }}
                      aria-label={`Edit ${option.name}`}
                      title="Edit"
                      className="rounded p-1 text-[var(--tm-64748b)] transition-colors hover:bg-slate-200/70 hover:text-[var(--tm-0f172a)]"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDelete(option.id);
                      }}
                      aria-label={`Delete ${option.name}`}
                      title="Delete"
                      className="rounded p-1 text-[var(--tm-64748b)] transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                    >
                      {isDeleting ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Trash2 className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}

            {filtered.length === 0 && (
              <p className="px-2 py-2 text-xs text-[var(--tm-64748b)]">
                {trimmedQuery
                  ? `No match. Click "+ Add" to create "${trimmedQuery}".`
                  : `No ${propertyLabel.toLowerCase()} yet. Type a name and click "+ Add".`}
              </p>
            )}
          </div>

          {selected && (
            <div className="mt-1.5 border-t border-[var(--tm-e2e8f0)] pt-1.5">
              <button
                type="button"
                onClick={() => {
                  onSelect(null);
                  setOpen(false);
                  setQuery("");
                }}
                className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs text-[var(--tm-64748b)] transition-colors hover:bg-slate-100 hover:text-[var(--tm-0f172a)]"
              >
                <X className="h-3.5 w-3.5" />
                <span>Clear selection</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
