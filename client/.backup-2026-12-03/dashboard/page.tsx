import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { DashboardClient } from "@/components/DashboardClient";
import { DashboardSkeleton } from "@/components/Skeletons";
import { COMPANY_SELECT_FIELDS, type Company } from "@/lib/companies";
import { createClient } from "@/lib/supabase/server";

async function DashboardContent() {
  await connection();
  const supabase = await createClient();
  // getClaims verifies the session token locally (no extra Auth round trip),
  // and runs in parallel with the companies query (RLS already limits rows to this user).
  const [{ data: claimsData }, { data: companies }] = await Promise.all([
    supabase.auth.getClaims(),
    supabase
      .from("companies")
      .select(COMPANY_SELECT_FIELDS)
      .order("created_at", { ascending: true }),
  ]);

  const claims = claimsData?.claims;
  if (!claims) {
    redirect("/login");
  }
  const user = {
    id: claims.sub,
    email: (claims.email as string | undefined) ?? null,
    user_metadata: (claims.user_metadata ?? {}) as Record<string, unknown>,
  };

  if (!companies || companies.length === 0) {
    redirect("/setup-company");
  }

  const userName =
    (user.user_metadata?.full_name as string | undefined) ?? null;
  const userEmail = user.email ?? null;

  return (
    <DashboardClient
      initialCompanies={companies as Company[]}
      userName={userName}
      userEmail={userEmail}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
