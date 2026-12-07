"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AuthCard } from "@/components/AuthCard";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.user && data.user.identities?.length === 0) {
        setError("An account with this email already exists.");
        return;
      }

      if (data.session) {
        router.push("/tasks");
        router.refresh();
        return;
      }

      setSuccessMessage("Check your email to confirm your account.");
    } catch {
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Get started with TaskMaster today"
      footerText="Already have an account?"
      footerLinkText="Sign in"
      footerLinkHref="/login"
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

        {successMessage && (
          <div
            role="status"
            className="rounded-lg border border-[var(--tm-dbeafe)] bg-[var(--tm-eff6ff)] px-3.5 py-2.5 text-sm font-medium text-[var(--tm-1d4ed8)]"
          >
            {successMessage}
          </div>
        )}

        <div>
          <label
            htmlFor="fullName"
            className="block text-sm font-medium text-[var(--tm-0f172a)]"
          >
            Full Name
          </label>
          <input
            id="fullName"
            type="text"
            required
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Alex Morgan"
            className="mt-1.5 block w-full rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-3.5 py-2.5 text-sm text-[var(--tm-0f172a)] placeholder:text-[var(--tm-64748b)] focus:border-[var(--tm-2563eb)] focus:outline-none focus:ring-2 focus:ring-[var(--tm-dbeafe)]"
          />
        </div>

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
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="mt-1.5 block w-full rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-3.5 py-2.5 text-sm text-[var(--tm-0f172a)] placeholder:text-[var(--tm-64748b)] focus:border-[var(--tm-2563eb)] focus:outline-none focus:ring-2 focus:ring-[var(--tm-dbeafe)]"
          />
        </div>

        <div>
          <label
            htmlFor="confirmPassword"
            className="block text-sm font-medium text-[var(--tm-0f172a)]"
          >
            Confirm Password
          </label>
          <input
            id="confirmPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
            className="mt-1.5 block w-full rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] px-3.5 py-2.5 text-sm text-[var(--tm-0f172a)] placeholder:text-[var(--tm-64748b)] focus:border-[var(--tm-2563eb)] focus:outline-none focus:ring-2 focus:ring-[var(--tm-dbeafe)]"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--tm-2563eb)] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--tm-1d4ed8)] focus:outline-none focus:ring-2 focus:ring-[var(--tm-dbeafe)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{loading ? "Creating account..." : "Create account"}</span>
        </button>
      </form>
    </AuthCard>
  );
}
