"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Building2, Loader2, X } from "lucide-react";
import {
  createCompanyForUser,
  DEFAULT_COMPANY_COLOR,
  validateCompanyName,
  type Company,
} from "@/lib/companies";
import { createClient } from "@/lib/supabase/client";
import {
  CompanyFormFields,
  type CompanyFormValues,
} from "./CompanyFormFields";

interface AddCompanyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCompanyAdded: (company: Company) => void;
}

/** Modal dialog for adding a new company from the dashboard switcher. */
export function AddCompanyModal({
  isOpen,
  onClose,
  onCompanyAdded,
}: AddCompanyModalProps) {
  const [values, setValues] = useState<CompanyFormValues>({
    name: "",
    dateStarted: "",
    position: "",
    employmentType: "full_time",
    color: DEFAULT_COMPANY_COLOR,
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const validation = validateCompanyName(values.name);
    if (!validation.valid) {
      setError(validation.error ?? "Please enter a valid company name.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setError("Your session has expired. Please sign in again.");
        return;
      }

      const { data, error: createError } = await createCompanyForUser(
        supabase,
        user.id,
        {
          name: validation.trimmed,
          date_started: values.dateStarted,
          position: values.position,
          employment_type: values.employmentType,
          color: values.color,
        }
      );

      if (createError || !data) {
        setError(createError ?? "Unable to add company. Please try again.");
        return;
      }

      onCompanyAdded(data);
      onClose();
    } catch {
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/35 px-4 py-8 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-company-title"
    >
      <div
        className="w-full max-w-lg rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-6 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--tm-e2e8f0)] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--tm-eff6ff)] text-[var(--tm-2563eb)]">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="add-company-title"
                className="text-lg font-semibold text-[var(--tm-0f172a)]"
              >
                Add new company
              </h2>
              <p className="text-xs text-[var(--tm-64748b)]">
                Set up a new company workspace and choose its color.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--tm-64748b)] hover:bg-slate-100 hover:text-[var(--tm-0f172a)]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
          <CompanyFormFields
            idPrefix="modal-company"
            values={values}
            error={error}
            onChange={setValues}
            onClearError={() => setError(null)}
            autoFocus
          />

          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--tm-e2e8f0)] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-4 py-2 text-sm font-medium text-[var(--tm-0f172a)] transition-colors hover:bg-[var(--tm-f8fafc)] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--tm-2563eb)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--tm-1d4ed8)] focus:outline-none focus:ring-2 focus:ring-[var(--tm-dbeafe)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{loading ? "Adding..." : "Add company"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
