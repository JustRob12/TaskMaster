"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { getRememberedShell, PAGE_TITLES } from "@/lib/shellState";
import { DashboardShell } from "./DashboardShell";

const noop = () => {};

/**
 * Loading-state shell: keeps the real logo, sidebar navigation and header on screen
 * and only shows a placeholder in the content area while the next page loads.
 */
export function ShellFallback({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const remembered = getRememberedShell();
  const company =
    remembered?.companies.find((c) => c.id === remembered.activeCompanyId) ?? null;
  const pageTitle = PAGE_TITLES[pathname] ?? "TaskMaster";

  return (
    <DashboardShell
      title={company ? `${pageTitle} · ${company.name}` : pageTitle}
      userName={remembered?.userName ?? null}
      userEmail={remembered?.userEmail ?? null}
      companies={remembered?.companies ?? []}
      activeCompany={company}
      onSelectCompany={noop}
      onOpenAddModal={noop}
    >
      {children}
    </DashboardShell>
  );
}
