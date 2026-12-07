"use client";

import { Briefcase, Building2, Calendar, Check } from "lucide-react";
import {
  COMPANY_COLORS,
  type EmploymentType,
} from "@/lib/companies";

export interface CompanyFormValues {
  name: string;
  dateStarted: string;
  position: string;
  employmentType: EmploymentType;
  color: string;
}

interface CompanyFormFieldsProps {
  idPrefix: string;
  values: CompanyFormValues;
  error: string | null;
  onChange: (next: CompanyFormValues) => void;
  onClearError: () => void;
  autoFocus?: boolean;
}

/** Reusable form fields for creating a company with role, start date, employment type, and color. */
export function CompanyFormFields({
  idPrefix,
  values,
  error,
  onChange,
  onClearError,
  autoFocus = false,
}: CompanyFormFieldsProps) {
  const previewLetter = values.name.trim().charAt(0).toUpperCase() || "C";
  const previewName = values.name.trim() || "Your Company";
  const selectedColorObj =
    COMPANY_COLORS.find((c) => c.hex === values.color) ?? COMPANY_COLORS[0];

  return (
    <div className="space-y-5">
      {/* Live switcher preview */}
      <div className="flex items-center justify-between rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-semibold text-white shadow-xs transition-colors"
            style={{ backgroundColor: values.color }}
          >
            {previewLetter}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[var(--tm-0f172a)]">
              {previewName}
            </p>
            <p className="truncate text-xs text-[var(--tm-64748b)]">
              {values.position.trim() || "Position"} ·{" "}
              {values.employmentType === "full_time" ? "Full-time" : "Part-time"}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-md bg-[var(--tm-surface)] px-2 py-1 text-[11px] font-medium text-[var(--tm-64748b)] ring-1 ring-[var(--tm-e2e8f0)]">
          Preview
        </span>
      </div>

      {/* Name of Company */}
      <div>
        <label
          htmlFor={`${idPrefix}-name`}
          className="block text-sm font-medium text-[var(--tm-0f172a)]"
        >
          Name of Company <span className="text-red-500">*</span>
        </label>
        <div className="relative mt-1.5">
          <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tm-64748b)]" />
          <input
            id={`${idPrefix}-name`}
            type="text"
            required
            maxLength={100}
            autoFocus={autoFocus}
            value={values.name}
            onChange={(e) => {
              onChange({ ...values, name: e.target.value });
              if (error) onClearError();
            }}
            placeholder="Acme Corporation"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${idPrefix}-name-error` : undefined}
            className={`block w-full rounded-lg border bg-[var(--tm-surface)] py-2.5 pr-3.5 pl-10 text-sm text-[var(--tm-0f172a)] placeholder:text-[var(--tm-64748b)] focus:outline-none focus:ring-2 ${
              error
                ? "border-red-300 focus:border-red-500 focus:ring-red-100"
                : "border-[var(--tm-e2e8f0)] focus:border-[var(--tm-2563eb)] focus:ring-[var(--tm-dbeafe)]"
            }`}
          />
        </div>
        {error && (
          <p
            id={`${idPrefix}-name-error`}
            role="alert"
            className="mt-1.5 text-sm text-red-600"
          >
            {error}
          </p>
        )}
      </div>

      {/* Date Started & Position */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`${idPrefix}-date`}
            className="block text-sm font-medium text-[var(--tm-0f172a)]"
          >
            Date Started
          </label>
          <div className="relative mt-1.5">
            <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tm-64748b)]" />
            <input
              id={`${idPrefix}-date`}
              type="date"
              value={values.dateStarted}
              onChange={(e) =>
                onChange({ ...values, dateStarted: e.target.value })
              }
              className="block w-full rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] py-2.5 pr-3.5 pl-10 text-sm text-[var(--tm-0f172a)] focus:border-[var(--tm-2563eb)] focus:outline-none focus:ring-2 focus:ring-[var(--tm-dbeafe)]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-position`}
            className="block text-sm font-medium text-[var(--tm-0f172a)]"
          >
            Position
          </label>
          <div className="relative mt-1.5">
            <Briefcase className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tm-64748b)]" />
            <input
              id={`${idPrefix}-position`}
              type="text"
              maxLength={100}
              value={values.position}
              onChange={(e) =>
                onChange({ ...values, position: e.target.value })
              }
              placeholder="e.g. Software Engineer"
              className="block w-full rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] py-2.5 pr-3.5 pl-10 text-sm text-[var(--tm-0f172a)] placeholder:text-[var(--tm-64748b)] focus:border-[var(--tm-2563eb)] focus:outline-none focus:ring-2 focus:ring-[var(--tm-dbeafe)]"
            />
          </div>
        </div>
      </div>

      {/* Employment Type: Full time or Part time */}
      <div>
        <span className="block text-sm font-medium text-[var(--tm-0f172a)]">
          Employment Type
        </span>
        <div
          role="radiogroup"
          aria-label="Employment Type"
          className="mt-1.5 grid grid-cols-2 gap-2 rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] p-1"
        >
          {(
            [
              { value: "full_time", label: "Full-time" },
              { value: "part_time", label: "Part-time" },
            ] as const
          ).map((option) => {
            const active = values.employmentType === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() =>
                  onChange({ ...values, employmentType: option.value })
                }
                className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[var(--tm-surface)] text-[var(--tm-2563eb)] shadow-xs ring-1 ring-[var(--tm-dbeafe)]"
                    : "text-[var(--tm-64748b)] hover:text-[var(--tm-0f172a)]"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dropdown Color Picker */}
      <div>
        <div className="flex items-center justify-between">
          <span className="block text-sm font-medium text-[var(--tm-0f172a)]">
            Company Color
          </span>
          <span className="text-xs text-[var(--tm-64748b)]">
            {selectedColorObj.label}
          </span>
        </div>
        <div
          role="radiogroup"
          aria-label="Company Color"
          className="mt-2 flex flex-wrap items-center gap-2.5"
        >
          {COMPANY_COLORS.map((swatch) => {
            const selected = values.color === swatch.hex;
            return (
              <button
                key={swatch.hex}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={swatch.label}
                title={swatch.label}
                onClick={() => onChange({ ...values, color: swatch.hex })}
                className={`flex h-8 w-8 items-center justify-center rounded-lg text-white transition-transform focus:outline-none ${
                  selected
                    ? "scale-105 ring-2 ring-[var(--tm-0f172a)] ring-offset-2"
                    : "hover:scale-105"
                }`}
                style={{ backgroundColor: swatch.hex }}
              >
                {selected && <Check className="h-4 w-4 stroke-[2.5]" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
