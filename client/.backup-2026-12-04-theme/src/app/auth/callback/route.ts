import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Exchange email confirmation code for a Supabase session and redirect appropriately. */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data: companies } = await supabase
        .from("companies")
        .select("id")
        .limit(1);

      const destination =
        !companies || companies.length === 0 ? "/setup-company" : "/tasks";
      return NextResponse.redirect(`${origin}${destination}`);
    }
  }

  return NextResponse.redirect(`${origin}/login`);
}
