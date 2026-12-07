"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ChevronDown,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  CalendarDays,
  User,
} from "lucide-react";
import type { Company } from "@/lib/companies";
import { CompanySwitcher } from "./CompanySwitcher";

interface NavbarProps {
  title: string;
  onMenuClick: () => void;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  userName?: string | null;
  userEmail?: string | null;
  onLogout?: () => Promise<void> | void;
  companies: Company[];
  activeCompany: Company | null;
  onSelectCompany: (companyId: string) => void;
  onOpenAddModal: () => void;
}

/** Top navigation bar with page title, compact mobile company switcher, search, and user menu. */
export function Navbar({
  title,
  onMenuClick,
  sidebarCollapsed = false,
  onToggleSidebar,
  userName,
  userEmail,
  onLogout,
  companies,
  activeCompany,
  onSelectCompany,
  onOpenAddModal,
}: NavbarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDropdownOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const displayName = userName?.trim() || "Account";
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  async function handleLogoutClick() {
    if (!onLogout) {
      setDropdownOpen(false);
      return;
    }
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg p-2 text-[var(--tm-64748b)] hover:bg-slate-100 hover:text-[var(--tm-0f172a)] lg:hidden"
          aria-label="Open sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Compact letter-avatar company switcher when sidebar is collapsed on mobile/tablet */}
        <div className="lg:hidden">
          {activeCompany ? (
            <CompanySwitcher
              compact
              companies={companies}
              activeCompany={activeCompany}
              onSelectCompany={onSelectCompany}
              onOpenAddModal={onOpenAddModal}
            />
          ) : (
            <div className="h-9 w-9 animate-pulse rounded-lg bg-slate-200" />
          )}
        </div>

        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-pressed={sidebarCollapsed}
            className="hidden rounded-lg p-2 text-[var(--tm-64748b)] transition-colors hover:bg-slate-100 hover:text-[var(--tm-0f172a)] lg:inline-flex"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-5 w-5" />
            ) : (
              <PanelLeftClose className="h-5 w-5" />
            )}
          </button>
        )}

        <h1 className="truncate text-lg font-semibold text-[var(--tm-0f172a)]">
          {title}
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        <TodayDate />

        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setDropdownOpen((prev) => !prev)}
            className="flex items-center gap-2 rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-1.5 pr-2.5 text-sm transition-colors hover:bg-[var(--tm-f8fafc)]"
            aria-expanded={dropdownOpen}
            aria-haspopup="menu"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--tm-eff6ff)] text-xs font-semibold text-[var(--tm-2563eb)]">
              {initials || <User className="h-4 w-4" />}
            </span>
            <ChevronDown className="h-4 w-4 text-[var(--tm-64748b)]" />
          </button>

          {dropdownOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-60 rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] py-1.5 shadow-lg"
            >
              <div className="border-b border-[var(--tm-e2e8f0)] px-4 py-2.5">
                <p className="truncate text-sm font-medium text-[var(--tm-0f172a)]">
                  {displayName}
                </p>
                {userEmail && (
                  <p className="truncate text-xs text-[var(--tm-64748b)]">
                    {userEmail}
                  </p>
                )}
              </div>
              <div className="p-1">
                <button
                  type="button"
                  role="menuitem"
                  disabled={loggingOut}
                  onClick={handleLogoutClick}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-[var(--tm-0f172a)] transition-colors hover:bg-[var(--tm-eff6ff)] hover:text-[var(--tm-2563eb)] disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{loggingOut ? "Logging out..." : "Log out"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

/* ---------- Today's date (updates at midnight; browser time zone) ---------- */

function subscribeToClock(callback: () => void) {
  const id = window.setInterval(callback, 60_000);
  return () => window.clearInterval(id);
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function TodayDate() {
  // Empty on the server so the date always comes from the user's own clock
  const key = useSyncExternalStore(subscribeToClock, todayKey, () => "");
  if (!key) return <div className="hidden h-9 w-56 sm:block" aria-hidden="true" />;

  const now = new Date();
  const long = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const short = now.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <div
      className="hidden h-9 items-center gap-2 rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)] px-3 text-sm text-[var(--tm-0f172a)] sm:inline-flex"
      title={long}
    >
      <CalendarDays className="h-4 w-4 text-[var(--tm-2563eb)]" />
      <time
        dateTime={`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`} className="font-medium whitespace-nowrap">
        <span className="md:hidden">{short}</span>
        <span className="hidden md:inline">{long}</span>
      </time>
    </div>
  );
}
