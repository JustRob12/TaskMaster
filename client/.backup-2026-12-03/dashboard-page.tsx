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
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: companies } = await supabase
    .from("companies")
    .select(COMPANY_SELECT_FIELDS)
    .eq("owner_user_id", user.id)
    .order("created_at", { ascending: true });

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
