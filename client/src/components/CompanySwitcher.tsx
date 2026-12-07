"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Plus } from "lucide-react";
import { DEFAULT_COMPANY_COLOR, type Company } from "@/lib/companies";

interface CompanySwitcherProps {
  companies: Company[];
  activeCompany: Company;
  onSelectCompany: (companyId: string) => void;
  onOpenAddModal: () => void;
  compact?: boolean;
}

/** Dropdown switcher for selecting or adding a company. */
export function CompanySwitcher({
  companies,
  activeCompany,
  onSelectCompany,
  onOpenAddModal,
  compact = false,
}: CompanySwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const initial = activeCompany.name.trim().charAt(0).toUpperCase() || "C";
  const activeColor = activeCompany.color || DEFAULT_COMPANY_COLOR;

  return (
    <div className="relative" ref={containerRef}>
      {compact ? (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label={`Switch company (${activeCompany.name})`}
          title={activeCompany.name}
          style={{ backgroundColor: activeColor }}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-sm font-semibold text-white shadow-xs transition-opacity hover:opacity-90"
        >
          {initial}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="menu"
          className="flex w-full items-center justify-between gap-2.5 rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-2.5 py-2 text-left transition-colors hover:bg-slate-50"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              style={{ backgroundColor: activeColor }}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-semibold text-white"
            >
              {initial}
            </span>
            <span className="truncate text-sm font-semibold text-[var(--tm-0f172a)]">
              {activeCompany.name}
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[var(--tm-64748b)] transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      )}

      {open && (
        <div
          role="menu"
          className={`absolute left-0 z-40 mt-2 rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] py-1.5 shadow-lg ${
            compact ? "w-60" : "w-full min-w-[220px]"
          }`}
        >
          <div className="max-h-60 overflow-y-auto px-1">
            {companies.map((company) => {
              const isActive = company.id === activeCompany.id;
              const letter = company.name.trim().charAt(0).toUpperCase() || "C";
              const itemColor = company.color || DEFAULT_COMPANY_COLOR;

              return (
                <button
                  key={company.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSelectCompany(company.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                    isActive
                      ? "bg-[var(--tm-eff6ff)] font-medium text-[var(--tm-2563eb)]"
                      : "text-[var(--tm-0f172a)] hover:bg-[var(--tm-f8fafc)]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      style={{ backgroundColor: itemColor }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold text-white"
                    >
                      {letter}
                    </span>
                    <span className="truncate">{company.name}</span>
                  </span>
                  {isActive && (
                    <Check className="h-4 w-4 shrink-0 text-[var(--tm-2563eb)]" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="my-1.5 border-t border-[var(--tm-e2e8f0)]" />

          <div className="px-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onOpenAddModal();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-[var(--tm-2563eb)] transition-colors hover:bg-[var(--tm-eff6ff)]"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Add new company</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
