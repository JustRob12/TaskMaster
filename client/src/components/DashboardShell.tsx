"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Company } from "@/lib/companies";
import { createClient } from "@/lib/supabase/client";
import { rememberShell, useSidebarCollapsed } from "@/lib/shellState";
import { Navbar } from "./Navbar";
import { Sidebar } from "./Sidebar";

interface DashboardShellProps {
  title: string;
  userName?: string | null;
  userEmail?: string | null;
  companies: Company[];
  /** null only for the loading placeholder shell. */
  activeCompany: Company | null;
  onSelectCompany: (companyId: string) => void;
  onOpenAddModal: () => void;
  children: ReactNode;
}

/** Responsive shell combining the collapsible sidebar, top navbar, and content area. */
export function DashboardShell({
  title,
  userName,
  userEmail,
  companies,
  activeCompany,
  onSelectCompany,
  onOpenAddModal,
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useSidebarCollapsed();

  // Remember the real shell so loading screens on the next page keep it on screen
  useEffect(() => {
    if (!activeCompany) return;
    rememberShell({
      userName: userName ?? null,
      userEmail: userEmail ?? null,
      companies,
      activeCompanyId: activeCompany.id,
    });
  }, [userName, userEmail, companies, activeCompany]);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[var(--tm-surface)]">
      <div className="print:hidden">
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          collapsed={collapsed}
          companies={companies}
          activeCompany={activeCompany}
          onSelectCompany={onSelectCompany}
          onOpenAddModal={onOpenAddModal}
        />
      </div>

      <div
        className={`flex min-h-screen flex-col transition-[padding] duration-200 print:min-h-0 print:pl-0 ${
          collapsed ? "lg:pl-[4.5rem]" : "lg:pl-64"
        }`}
      >
        <div className="contents print:hidden">
          <Navbar
            title={title}
            onMenuClick={() => setSidebarOpen(true)}
            sidebarCollapsed={collapsed}
            onToggleSidebar={() => setCollapsed(!collapsed)}
            userName={userName}
            userEmail={userEmail}
            onLogout={handleLogout}
            companies={companies}
            activeCompany={activeCompany}
            onSelectCompany={onSelectCompany}
            onOpenAddModal={onOpenAddModal}
          />
        </div>
        <main className="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-8 print:p-0">{children}</main>
      </div>
    </div>
  );
}
