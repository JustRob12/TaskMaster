"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, Menu, Search, User } from "lucide-react";
import type { Company } from "@/lib/companies";
import { CompanySwitcher } from "./CompanySwitcher";

interface NavbarProps {
  title: string;
  onMenuClick: () => void;
  userName?: string | null;
  userEmail?: string | null;
  onLogout?: () => Promise<void> | void;
  companies: Company[];
  activeCompany: Company;
  onSelectCompany: (companyId: string) => void;
  onOpenAddModal: () => void;
}

/** Top navigation bar with page title, compact mobile company switcher, search, and user menu. */
export function Navbar({
  title,
  onMenuClick,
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
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg p-2 text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A] lg:hidden"
          aria-label="Open sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Compact letter-avatar company switcher when sidebar is collapsed on mobile/tablet */}
        <div className="lg:hidden">
          <CompanySwitcher
            compact
            companies={companies}
            activeCompany={activeCompany}
            onSelectCompany={onSelectCompany}
            onOpenAddModal={onOpenAddModal}
          />
        </div>

        <h1 className="truncate text-lg font-semibold text-[#0F172A]">
          {title}
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        <div className="relative hidden sm:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            placeholder="Search tasks..."
            aria-label="Search tasks"
            className="h-9 w-56 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DBEAFE] md:w-64"
          />
        </div>

        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setDropdownOpen((prev) => !prev)}
            className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white p-1.5 pr-2.5 text-sm transition-colors hover:bg-[#F8FAFC]"
            aria-expanded={dropdownOpen}
            aria-haspopup="menu"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EFF6FF] text-xs font-semibold text-[#2563EB]">
              {initials || <User className="h-4 w-4" />}
            </span>
            <ChevronDown className="h-4 w-4 text-[#64748B]" />
          </button>

          {dropdownOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-60 rounded-xl border border-[#E2E8F0] bg-white py-1.5 shadow-lg"
            >
              <div className="border-b border-[#E2E8F0] px-4 py-2.5">
                <p className="truncate text-sm font-medium text-[#0F172A]">
                  {displayName}
                </p>
                {userEmail && (
                  <p className="truncate text-xs text-[#64748B]">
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
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-[#0F172A] transition-colors hover:bg-[#EFF6FF] hover:text-[#2563EB] disabled:opacity-50"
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
