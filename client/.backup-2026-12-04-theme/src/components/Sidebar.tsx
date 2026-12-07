"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Calendar,
  CheckSquare,
  Settings,
  X,
} from "lucide-react";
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
  { label: "Settings", href: "#", icon: Settings },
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

  function renderNav(isCollapsed: boolean, isMobile: boolean) {
    return (
      <div className="flex h-full flex-col border-r border-[#E2E8F0] bg-[#F8FAFC]">
        <div
          className={`flex h-16 shrink-0 items-center border-b border-[#E2E8F0] ${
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
              className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-200/60 hover:text-[#0F172A]"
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
              className={`animate-pulse rounded-lg border border-[#E2E8F0] bg-white ${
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
            const isActive = item.href !== "#" && pathname === item.href;

            return (
              <Link
                key={item.label}
                href={item.href}
                prefetch={item.href !== "#"}
                title={isCollapsed ? item.label : undefined}
                onClick={(e) => {
                  if (item.href === "#") e.preventDefault();
                  else onClose();
                }}
                className={`flex items-center rounded-lg text-sm font-medium transition-colors ${
                  isCollapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"
                } ${
                  isActive
                    ? "bg-[#EFF6FF] text-[#2563EB]"
                    : "text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]"
                }`}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? "text-[#2563EB]" : "text-[#64748B]"}`}
                />
                {isCollapsed ? <span className="sr-only">{item.label}</span> : <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div
          className={`border-t border-[#E2E8F0] py-3 text-[11px] text-[#94A3B8] ${
            isCollapsed ? "flex justify-center px-2" : "px-6"
          }`}
        >
          {isCollapsed ? (
            <span
              title="Made by Roberto Prisoris"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[10px] font-semibold text-[#64748B] ring-1 ring-[#E2E8F0]"
            >
              RP
            </span>
          ) : (
            <p>
              Made by <span className="font-medium text-[#475569]">Roberto Prisoris</span>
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
