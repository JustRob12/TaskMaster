"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, LogOut } from "lucide-react";
import {
  CompanyFormFields,
  type CompanyFormValues,
} from "@/components/CompanyFormFields";
import { Logo } from "@/components/Logo";
import {
  ACTIVE_COMPANY_STORAGE_KEY,
  createCompanyForUser,
  DEFAULT_COMPANY_COLOR,
  validateCompanyName,
} from "@/lib/companies";
import { createClient } from "@/lib/supabase/client";

export default function SetupCompanyPage() {
  const router = useRouter();
  const [values, setValues] = useState<CompanyFormValues>({
    name: "",
    dateStarted: "",
    position: "",
    employmentType: "full_time",
    color: DEFAULT_COMPANY_COLOR,
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const validation = validateCompanyName(values.name);
    if (!validation.valid) {
      setError(validation.error ?? "Please enter a valid company name.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        router.push("/login");
        return;
      }

      const { data, error: createError } = await createCompanyForUser(
        supabase,
        user.id,
        {
          name: validation.trimmed,
          date_started: values.dateStarted,
          position: values.position,
          employment_type: values.employmentType,
          color: values.color,
        }
      );

      if (createError || !data) {
        setError(createError ?? "Unable to save company. Please try again.");
        return;
      }

      localStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, data.id);
      router.push("/tasks");
      router.refresh();
    } catch {
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--tm-f8fafc)]">
      {/* Page Header */}
      <header className="border-b border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="hidden h-4 w-px bg-[var(--tm-e2e8f0)] sm:inline-block" />
            <span className="hidden rounded-full bg-[var(--tm-eff6ff)] px-2.5 py-0.5 text-xs font-medium text-[var(--tm-2563eb)] sm:inline-block">
              Company Setup
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-3 py-1.5 text-xs font-medium text-[var(--tm-64748b)] transition-colors hover:bg-[var(--tm-f8fafc)] hover:text-[var(--tm-0f172a)]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      {/* Main Card */}
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-lg rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-6 shadow-sm sm:p-8">
          <div className="border-b border-[var(--tm-e2e8f0)] pb-5">
            <p className="text-xs font-semibold tracking-wider text-[var(--tm-2563eb)] uppercase">
              Workspace Setup
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--tm-0f172a)]">
              Which company are you working with?
            </h1>
            <p className="mt-1.5 text-sm text-[var(--tm-64748b)]">
              Enter your company details to get started. You can add more
              companies later.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
            <CompanyFormFields
              idPrefix="setup-company"
              values={values}
              error={error}
              onChange={setValues}
              onClearError={() => setError(null)}
              autoFocus
            />

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--tm-2563eb)] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--tm-1d4ed8)] focus:outline-none focus:ring-2 focus:ring-[var(--tm-dbeafe)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving workspace...</span>
                </>
              ) : (
                <>
                  <span>Continue</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
