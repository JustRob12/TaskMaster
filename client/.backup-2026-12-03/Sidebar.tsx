"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Calendar,
  CheckSquare,
  LayoutDashboard,
  Settings,
  X,
} from "lucide-react";
import type { Company } from "@/lib/companies";
import { CompanySwitcher } from "./CompanySwitcher";
import { Logo } from "./Logo";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  companies: Company[];
  activeCompany: Company;
  onSelectCompany: (companyId: string) => void;
  onOpenAddModal: () => void;
}

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "My Tasks", href: "/tasks", icon: CheckSquare },
  { label: "Reports", href: "/reports", icon: BarChart3 },
  { label: "Calendar", href: "/calendar", icon: Calendar },
  { label: "Settings", href: "#", icon: Settings },
] as const;

/** Collapsible left navigation sidebar with company switcher at the top. */
export function Sidebar({
  isOpen,
  onClose,
  companies,
  activeCompany,
  onSelectCompany,
  onOpenAddModal,
}: SidebarProps) {
  const pathname = usePathname();

  const navContent = (
    <div className="flex h-full flex-col border-r border-[#E2E8F0] bg-[#F8FAFC]">
      <div className="flex h-16 items-center justify-between border-b border-[#E2E8F0] px-6">
        <Link href="/dashboard" onClick={onClose}>
          <Logo />
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-200/60 hover:text-[#0F172A] lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-3 pt-4 pb-2">
        <CompanySwitcher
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
      </div>

      <nav className="flex-1 space-y-1 px-3 py-3" aria-label="Sidebar">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.href !== "#" && pathname === item.href;

          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={(e) => {
                if (item.href === "#") {
                  e.preventDefault();
                } else {
                  onClose();
                }
              }}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-[#EFF6FF] text-[#2563EB]"
                  : "text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]"
              }`}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? "text-[#2563EB]" : "text-[#64748B]"
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col">
        {navContent}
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
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
