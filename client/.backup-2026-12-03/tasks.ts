import type { SupabaseClient } from "@supabase/supabase-js";

export type TaskOptionTable = "brief_sources" | "task_types" | "task_statuses";

export interface TaskOption {
  id: string;
  company_id: string;
  owner_user_id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface TaskItem {
  id: string;
  company_id: string;
  owner_user_id: string;
  deliverable_name: string;
  brief_source_id: string | null;
  type_id: string | null;
  status_id: string | null;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
}

export const TASK_SELECT_FIELDS =
  "id, company_id, owner_user_id, deliverable_name, brief_source_id, type_id, status_id, start_date, end_date, created_at";

export const OPTION_SELECT_FIELDS =
  "id, company_id, owner_user_id, name, color, created_at";

const OPTION_PALETTE = [
  "blue",
  "purple",
  "emerald",
  "amber",
  "rose",
  "indigo",
  "teal",
] as const;

export function getOptionBadgeClasses(color: string): string {
  switch (color) {
    case "indigo":
      return "bg-indigo-50 text-indigo-700 border-indigo-200";
    case "emerald":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "amber":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "rose":
      return "bg-rose-50 text-rose-700 border-rose-200";
    case "purple":
      return "bg-purple-50 text-purple-700 border-purple-200";
    case "teal":
      return "bg-teal-50 text-teal-700 border-teal-200";
    default:
      return "bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]";
  }
}

export function getOptionDotClass(color: string): string {
  switch (color) {
    case "indigo":
      return "bg-indigo-500";
    case "emerald":
      return "bg-emerald-500";
    case "amber":
      return "bg-amber-500";
    case "rose":
      return "bg-rose-500";
    case "purple":
      return "bg-purple-500";
    case "teal":
      return "bg-teal-500";
    default:
      return "bg-[#2563EB]";
  }
}

/** Create a reusable option (Brief Source, Type, or Status) for a company. */
export async function createTaskOption(
  supabase: SupabaseClient,
  table: TaskOptionTable,
  companyId: string,
  userId: string,
  rawName: string,
  existingCount = 0
): Promise<{ data: TaskOption | null; error: string | null }> {
  const trimmed = rawName.trim();
  if (!trimmed) {
    return { data: null, error: "Name is required." };
  }

  const { data: existing } = await supabase
    .from(table)
    .select(OPTION_SELECT_FIELDS)
    .eq("company_id", companyId);

  const match = (existing ?? []).find(
    (item) => item.name.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (match) {
    return { data: match as TaskOption, error: null };
  }

  const color = OPTION_PALETTE[existingCount % OPTION_PALETTE.length];

  const { data, error } = await supabase
    .from(table)
    .insert({
      company_id: companyId,
      owner_user_id: userId,
      name: trimmed,
      color,
    })
    .select(OPTION_SELECT_FIELDS)
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: data as TaskOption, error: null };
}

/** Rename an existing Brief Source, Type, or Status option. */
export async function renameTaskOption(
  supabase: SupabaseClient,
  table: TaskOptionTable,
  optionId: string,
  companyId: string,
  rawName: string
): Promise<{ data: TaskOption | null; error: string | null }> {
  const trimmed = rawName.trim();
  if (!trimmed) {
    return { data: null, error: "Name cannot be empty." };
  }

  const { data: existing } = await supabase
    .from(table)
    .select("id, name")
    .eq("company_id", companyId);

  const duplicate = (existing ?? []).some(
    (item) =>
      item.id !== optionId &&
      item.name.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (duplicate) {
    return { data: null, error: "An option with this name already exists." };
  }

  const { data, error } = await supabase
    .from(table)
    .update({ name: trimmed })
    .eq("id", optionId)
    .select(OPTION_SELECT_FIELDS)
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: data as TaskOption, error: null };
}

/** Delete an existing Brief Source, Type, or Status option. */
export async function deleteTaskOption(
  supabase: SupabaseClient,
  table: TaskOptionTable,
  optionId: string
): Promise<{ error: string | null }> {
  const { error } = await supabase.from(table).delete().eq("id", optionId);
  return { error: error ? error.message : null };
}

/** Check whether a status name represents a finished/completed brief. */
export function isFinishedStatusName(name?: string | null): boolean {
  if (!name) return false;
  const normalized = name.trim().toLowerCase();
  return (
    normalized === "done" ||
    normalized === "completed" ||
    normalized === "complete" ||
    normalized === "finished" ||
    normalized === "finish"
  );
}
