import type { SupabaseClient } from "@supabase/supabase-js";

export type EmploymentType = "full_time" | "part_time";

export interface Company {
  id: string;
  name: string;
  date_started: string | null;
  position: string | null;
  employment_type: EmploymentType;
  color: string;
  owner_user_id: string;
  created_at: string;
}

export interface CreateCompanyInput {
  name: string;
  date_started?: string;
  position?: string;
  employment_type?: EmploymentType;
  color?: string;
}

export const COMPANY_SELECT_FIELDS =
  "id, name, date_started, position, employment_type, color, owner_user_id, created_at";

export const ACTIVE_COMPANY_STORAGE_KEY = "activeCompanyId";

export const COMPANY_COLORS = [
  { label: "Blue", hex: "#2563EB" },
  { label: "Indigo", hex: "#4F46E5" },
  { label: "Emerald", hex: "#059669" },
  { label: "Teal", hex: "#0D9488" },
  { label: "Amber", hex: "#D97706" },
  { label: "Rose", hex: "#E11D48" },
  { label: "Purple", hex: "#7C3AED" },
  { label: "Slate", hex: "#475569" },
] as const;

export const DEFAULT_COMPANY_COLOR = COMPANY_COLORS[0].hex;

/** Validate and normalize a company name (2-100 characters after trimming). */
export function validateCompanyName(rawName: string): {
  valid: boolean;
  trimmed: string;
  error?: string;
} {
  const trimmed = rawName.trim();
  if (!trimmed) {
    return { valid: false, trimmed, error: "Company name is required." };
  }
  if (trimmed.length < 2) {
    return {
      valid: false,
      trimmed,
      error: "Company name must be at least 2 characters.",
    };
  }
  if (trimmed.length > 100) {
    return {
      valid: false,
      trimmed,
      error: "Company name must be 100 characters or fewer.",
    };
  }
  return { valid: true, trimmed };
}

/** Create a new company for the given user, preventing case-insensitive duplicates. */
export async function createCompanyForUser(
  supabase: SupabaseClient,
  userId: string,
  input: CreateCompanyInput
): Promise<{ data: Company | null; error: string | null }> {
  const validation = validateCompanyName(input.name);
  if (!validation.valid) {
    return { data: null, error: validation.error ?? "Invalid company name." };
  }

  const { data: existing, error: checkError } = await supabase
    .from("companies")
    .select("id, name")
    .eq("owner_user_id", userId);

  if (checkError) {
    return { data: null, error: checkError.message };
  }

  const normalizedTarget = validation.trimmed.toLowerCase();
  const hasDuplicate = (existing ?? []).some(
    (c) => c.name.trim().toLowerCase() === normalizedTarget
  );

  if (hasDuplicate) {
    return {
      data: null,
      error: "You already have a company with this name.",
    };
  }

  const trimmedPosition = input.position?.trim() || null;
  const dateStarted = input.date_started?.trim() || null;
  const employmentType: EmploymentType =
    input.employment_type === "part_time" ? "part_time" : "full_time";
  const color = input.color || DEFAULT_COMPANY_COLOR;

  const { data, error: insertError } = await supabase
    .from("companies")
    .insert({
      name: validation.trimmed,
      date_started: dateStarted,
      position: trimmedPosition,
      employment_type: employmentType,
      color,
      owner_user_id: userId,
    })
    .select(COMPANY_SELECT_FIELDS)
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      return {
        data: null,
        error: "You already have a company with this name.",
      };
    }
    return { data: null, error: insertError.message };
  }

  return { data: data as Company, error: null };
}
