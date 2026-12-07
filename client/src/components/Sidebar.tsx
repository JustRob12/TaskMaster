"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Calendar,
  CheckSquare,
  Moon,
  Sun,
  X,
} from "lucide-react";
import { useTheme } from "@/lib/theme";
import type { Company } from "@/lib/companies";
import { CompanySwitcher } from "./CompanySwitcher";
import { Logo } from "./Logo";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  collapsed: boolean;
  companies: Company[];
  /** null while a page is still loading — shows a placeholder instead of the switcher. */
  activeCompany: Company | null;
  onSelectCompany: (companyId: string) => void;
  onOpenAddModal: () => void;
}

const NAV_ITEMS = [
  { label: "My Tasks", href: "/tasks", icon: CheckSquare },
  { label: "Reports", href: "/reports", icon: BarChart3 },
  { label: "Calendar", href: "/calendar", icon: Calendar },
] as const;

/** Left navigation: full width or collapsed to icons on desktop, drawer on mobile. */
export function Sidebar({
  isOpen,
  onClose,
  collapsed,
  companies,
  activeCompany,
  onSelectCompany,
  onOpenAddModal,
}: SidebarProps) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  function renderNav(isCollapsed: boolean, isMobile: boolean) {
    return (
      <div className="flex h-full flex-col border-r border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)]">
        <div
          className={`flex h-16 shrink-0 items-center border-b border-[var(--tm-e2e8f0)] ${
            isCollapsed ? "justify-center px-2" : "justify-between px-6"
          }`}
        >
          <Link href="/tasks" onClick={onClose} aria-label="TaskMaster home">
            <Logo iconOnly={isCollapsed} />
          </Link>
          {isMobile && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[var(--tm-64748b)] hover:bg-slate-200/60 hover:text-[var(--tm-0f172a)]"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className={`pt-4 pb-2 ${isCollapsed ? "flex justify-center px-2" : "px-3"}`}>
          {activeCompany ? (
            <CompanySwitcher
              compact={isCollapsed}
              companies={companies}
              activeCompany={activeCompany}
              onSelectCompany={(id) => {
                onSelectCompany(id);
                onClose();
              }}
              onOpenAddModal={() => {
                onClose();
                onOpenAddModal();
              }}
            />
          ) : (
            <div
              className={`animate-pulse rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] ${
                isCollapsed ? "h-9 w-9" : "h-11 w-full"
              }`}
            />
          )}
        </div>

        <nav
          className={`flex-1 space-y-1 py-3 ${isCollapsed ? "px-2" : "px-3"}`}
          aria-label="Sidebar"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.label}
                href={item.href}
                title={isCollapsed ? item.label : undefined}
                onClick={onClose}
                className={`flex items-center rounded-lg text-sm font-medium transition-colors ${
                  isCollapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"
                } ${
                  isActive
                    ? "bg-[var(--tm-eff6ff)] text-[var(--tm-2563eb)]"
                    : "text-[var(--tm-64748b)] hover:bg-slate-100 hover:text-[var(--tm-0f172a)]"
                }`}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? "text-[var(--tm-2563eb)]" : "text-[var(--tm-64748b)]"}`}
                />
                {isCollapsed ? <span className="sr-only">{item.label}</span> : <span>{item.label}</span>}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={toggleTheme}
            role="switch"
            aria-checked={isDark}
            title={isCollapsed ? (isDark ? "Switch to light mode" : "Switch to dark mode") : undefined}
            className={`flex w-full items-center rounded-lg text-sm font-medium text-[var(--tm-64748b)] transition-colors hover:bg-slate-100 hover:text-[var(--tm-0f172a)] ${
              isCollapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"
            }`}
          >
            {isDark ? <Sun className="h-4 w-4 shrink-0" /> : <Moon className="h-4 w-4 shrink-0" />}
            {isCollapsed ? (
              <span className="sr-only">{isDark ? "Light mode" : "Dark mode"}</span>
            ) : (
              <>
                <span className="flex-1 text-left">{isDark ? "Light mode" : "Dark mode"}</span>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    isDark ? "bg-[var(--tm-2563eb)]" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                      isDark ? "translate-x-4" : "translate-x-0.5"
                    }`}
                  />
                </span>
              </>
            )}
          </button>
        </nav>

        <div
          className={`border-t border-[var(--tm-e2e8f0)] py-3 text-[11px] text-[var(--tm-94a3b8)] ${
            isCollapsed ? "flex justify-center px-2" : "px-6"
          }`}
        >
          {isCollapsed ? (
            <span
              title="Made by Roberto Prisoris"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--tm-surface)] text-[10px] font-semibold text-[var(--tm-64748b)] ring-1 ring-[var(--tm-e2e8f0)]"
            >
              RP
            </span>
          ) : (
            <p>
              Made by <span className="font-medium text-[var(--tm-475569)]">Roberto Prisoris</span>
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden transition-[width] duration-200 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col ${
          collapsed ? "lg:w-[4.5rem]" : "lg:w-64"
        }`}
      >
        {renderNav(collapsed, false)}
      </aside>

      {/* Mobile drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-64 max-w-[80vw] flex-col">
            {renderNav(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
