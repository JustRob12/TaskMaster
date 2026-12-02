"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ClipboardList, Clock, ListTodo } from "lucide-react";
import {
  ACTIVE_COMPANY_STORAGE_KEY,
  COMPANY_SELECT_FIELDS,
  type Company,
} from "@/lib/companies";
import { createClient } from "@/lib/supabase/client";
import { prefetchCompanyData } from "@/lib/companyDataCache";
import { AddCompanyModal } from "./AddCompanyModal";
import { DashboardShell } from "./DashboardShell";
import { StatCard } from "./StatCard";

interface DashboardClientProps {
  initialCompanies: Company[];
  userName?: string | null;
  userEmail?: string | null;
}

interface CompanyStats {
  total: number;
  inProgress: number;
  completed: number;
}

const EMPTY_STATS: CompanyStats = {
  total: 0,
  inProgress: 0,
  completed: 0,
};

/** Client-side dashboard state managing active company selection and company-scoped data. */
export function DashboardClient({
  initialCompanies,
  userName,
  userEmail,
}: DashboardClientProps) {
  const router = useRouter();
  const [companies, setCompanies] = useState<Company[]>(initialCompanies);
  const [activeCompanyId, setActiveCompanyId] = useState<string>(
    initialCompanies[0]?.id ?? ""
  );
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [stats, setStats] = useState<CompanyStats>(EMPTY_STATS);
  const [refreshing, setRefreshing] = useState(false);

  const refreshCompanyData = useCallback(
    async (companyId: string) => {
      try {
        const supabase = createClient();
        const { data: latestCompanies, error } = await supabase
          .from("companies")
          .select(COMPANY_SELECT_FIELDS)
          .order("created_at", { ascending: true });

        if (!error && latestCompanies) {
          const typedCompanies = latestCompanies as Company[];
          if (typedCompanies.length === 0) {
            localStorage.removeItem(ACTIVE_COMPANY_STORAGE_KEY);
            router.push("/setup-company");
            return;
          }

          setCompanies(typedCompanies);
          const stillExists = typedCompanies.some((c) => c.id === companyId);
          const resolvedId = stillExists ? companyId : typedCompanies[0].id;
          setActiveCompanyId(resolvedId);
          localStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, resolvedId);
        }

        // Placeholder for company-filtered task stats once tasks table is added
        setStats(EMPTY_STATS);
      } finally {
        setRefreshing(false);
      }
    },
    [router]
  );

  // Restore last-used activeCompanyId from localStorage on mount and refresh company data
  useEffect(() => {
    if (initialCompanies.length === 0) {
      localStorage.removeItem(ACTIVE_COMPANY_STORAGE_KEY);
      router.push("/setup-company");
      return;
    }

    const storedId = localStorage.getItem(ACTIVE_COMPANY_STORAGE_KEY);
    const matchingCompany = initialCompanies.find((c) => c.id === storedId);
    const resolvedId = matchingCompany
      ? matchingCompany.id
      : initialCompanies[0].id;

    localStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, resolvedId);
    void refreshCompanyData(resolvedId);
    // Warm the cache so My Tasks / Reports / Calendar open instantly
    prefetchCompanyData(resolvedId);
  }, [initialCompanies, refreshCompanyData, router]);

  const activeCompany = useMemo(
    () => companies.find((c) => c.id === activeCompanyId) ?? companies[0],
    [companies, activeCompanyId]
  );

  function handleSelectCompany(companyId: string) {
    if (companyId === activeCompanyId) return;
    setRefreshing(true);
    setActiveCompanyId(companyId);
    localStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, companyId);
    void refreshCompanyData(companyId);
  }

  function handleCompanyAdded(newCompany: Company) {
    setCompanies((prev) => [...prev, newCompany]);
    setActiveCompanyId(newCompany.id);
    localStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, newCompany.id);
    setStats(EMPTY_STATS);
  }

  if (!activeCompany) {
    return null;
  }

  return (
    <>
      <DashboardShell
        title={`Dashboard · ${activeCompany.name}`}
        userName={userName}
        userEmail={userEmail}
        companies={companies}
        activeCompany={activeCompany}
        onSelectCompany={handleSelectCompany}
        onOpenAddModal={() => setAddModalOpen(true)}
      >
        <div
          key={activeCompany.id}
          className={`mx-auto max-w-6xl space-y-8 transition-opacity ${
            refreshing ? "opacity-75" : "opacity-100"
          }`}
        >
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
              Welcome to TaskMaster
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Viewing workspace for{" "}
              <span className="font-medium text-[#0F172A]">
                {activeCompany.name}
              </span>
              . Track and organize your tasks in one place.
            </p>
          </div>

          <section
            aria-label="Task summary"
            className="grid grid-cols-1 gap-5 sm:grid-cols-3"
          >
            <StatCard
              label="Total Tasks"
              value={stats.total}
              icon={<ListTodo className="h-5 w-5" />}
            />
            <StatCard
              label="In Progress"
              value={stats.inProgress}
              icon={<Clock className="h-5 w-5" />}
            />
            <StatCard
              label="Completed"
              value={stats.completed}
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
          </section>

          <section className="rounded-xl border border-[#E2E8F0] bg-white px-6 py-14 text-center shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <ClipboardList className="h-6 w-6" />
            </div>
            <p className="mt-4 text-sm font-medium text-[#64748B]">
              No tasks yet — your tasks will appear here.
            </p>
          </section>
        </div>
      </DashboardShell>

      {addModalOpen && (
        <AddCompanyModal
          isOpen={addModalOpen}
          onClose={() => setAddModalOpen(false)}
          onCompanyAdded={handleCompanyAdded}
        />
      )}
    </>
  );
}
