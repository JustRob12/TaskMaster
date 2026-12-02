"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Company } from "@/lib/companies";
import { createClient } from "@/lib/supabase/client";
import { Navbar } from "./Navbar";
import { Sidebar } from "./Sidebar";

interface DashboardShellProps {
  title: string;
  userName?: string | null;
  userEmail?: string | null;
  companies: Company[];
  activeCompany: Company;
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

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-white">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        companies={companies}
        activeCompany={activeCompany}
        onSelectCompany={onSelectCompany}
        onOpenAddModal={onOpenAddModal}
      />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <Navbar
          title={title}
          onMenuClick={() => setSidebarOpen(true)}
          userName={userName}
          userEmail={userEmail}
          onLogout={handleLogout}
          companies={companies}
          activeCompany={activeCompany}
          onSelectCompany={onSelectCompany}
          onOpenAddModal={onOpenAddModal}
        />
        <main className="flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
