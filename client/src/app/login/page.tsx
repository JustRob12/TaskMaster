"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AuthCard } from "@/components/AuthCard";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      const { data: companies } = await supabase
        .from("companies")
        .select("id")
        .limit(1);

      if (!companies || companies.length === 0) {
        router.push("/setup-company");
      } else {
        router.push("/tasks");
      }
      router.refresh();
    } catch {
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to your TaskMaster account"
      footerText="Don't have an account?"
      footerLinkText="Sign up"
      footerLinkHref="/register"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-[var(--tm-0f172a)]"
          >
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1.5 block w-full rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-3.5 py-2.5 text-sm text-[var(--tm-0f172a)] placeholder:text-[var(--tm-64748b)] focus:border-[var(--tm-2563eb)] focus:outline-none focus:ring-2 focus:ring-[var(--tm-dbeafe)]"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-[var(--tm-0f172a)]"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="mt-1.5 block w-full rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-3.5 py-2.5 text-sm text-[var(--tm-0f172a)] placeholder:text-[var(--tm-64748b)] focus:border-[var(--tm-2563eb)] focus:outline-none focus:ring-2 focus:ring-[var(--tm-dbeafe)]"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--tm-2563eb)] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--tm-1d4ed8)] focus:outline-none focus:ring-2 focus:ring-[var(--tm-dbeafe)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{loading ? "Signing in..." : "Sign in"}</span>
        </button>
      </form>
    </AuthCard>
  );
}
