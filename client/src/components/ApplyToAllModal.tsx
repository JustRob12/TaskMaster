"use client";

import { useEffect, useState } from "react";
import { Loader2, Tag, X } from "lucide-react";

interface ApplyToAllModalProps {
  isOpen: boolean;
  propertyLabel: string;
  optionName: string;
  onClose: () => void;
  onConfirm: (applyToAll: boolean) => Promise<void>;
}

/** Confirmation modal asking whether a newly added Type or Status should apply to all tasks. */
export function ApplyToAllModal({
  isOpen,
  propertyLabel,
  optionName,
  onClose,
  onConfirm,
}: ApplyToAllModalProps) {
  const [applyToAll, setApplyToAll] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) {
        onClose();
      }
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  async function handleConfirm() {
    setSaving(true);
    try {
      await onConfirm(applyToAll);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 px-4 backdrop-blur-[1px]"
      onClick={() => {
        if (!saving) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="apply-to-all-title"
    >
      <div
        className="w-full max-w-md rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-6 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--tm-eff6ff)] text-[var(--tm-2563eb)]">
              <Tag className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="apply-to-all-title"
                className="text-base font-semibold text-[var(--tm-0f172a)]"
              >
                Add &ldquo;{optionName}&rdquo; to {propertyLabel}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--tm-64748b)]">
                Choose how you want to apply this new {propertyLabel.toLowerCase()}.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--tm-64748b)] hover:bg-slate-100 hover:text-[var(--tm-0f172a)] disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] p-3.5 transition-colors hover:border-[var(--tm-dbeafe)] hover:bg-[var(--tm-eff6ff)]/40">
          <input
            type="checkbox"
            checked={applyToAll}
            onChange={(e) => setApplyToAll(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[var(--tm-e2e8f0)] text-[var(--tm-2563eb)] focus:ring-[var(--tm-2563eb)]"
          />
          <div>
            <span className="block text-sm font-medium text-[var(--tm-0f172a)]">
              Apply to all deliverables
            </span>
            <span className="mt-0.5 block text-xs text-[var(--tm-64748b)]">
              When checked, all existing deliverables in this company will be
              updated to &ldquo;{optionName}&rdquo;. Otherwise, it will only be
              applied to this row.
            </span>
          </div>
        </label>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-4 py-2 text-sm font-medium text-[var(--tm-0f172a)] transition-colors hover:bg-[var(--tm-f8fafc)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleConfirm()}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--tm-2563eb)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--tm-1d4ed8)] focus:outline-none focus:ring-2 focus:ring-[var(--tm-dbeafe)] disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{saving ? "Saving..." : "Confirm"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
