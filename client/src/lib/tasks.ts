import type { SupabaseClient } from "@supabase/supabase-js";

export type TaskOptionTable = "brief_sources" | "task_types" | "task_statuses";

export interface TaskOption {
  id: string;
  company_id: string;
  owner_user_id: string;
  name: string;
  color: string;
  created_at: string;
  /** Only present on task_statuses (Board column order). */
  position?: number;
  /** Only present on task_statuses (marks a "done" status). */
  is_complete?: boolean;
}

export type TaskPriority = "urgent" | "high" | "normal" | "low";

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
  description: string | null;
  priority: TaskPriority | null;
  position: number | null;
  completed_at: string | null;
  updated_at: string | null;
  created_at: string;
}

/** Fields the UI is allowed to edit on a task. */
export type TaskPatch = Partial<
  Pick<
    TaskItem,
    | "deliverable_name"
    | "brief_source_id"
    | "type_id"
    | "status_id"
    | "start_date"
    | "end_date"
    | "completed_at"
    | "description"
    | "priority"
    | "position"
  >
>;

export type NewTaskInput = {
  deliverable_name: string;
  brief_source_id: string | null;
  type_id: string | null;
  status_id: string | null;
  start_date: string | null;
  end_date: string | null;
  priority?: TaskPriority | null;
  description?: string | null;
  position?: number | null;
};

export const TASK_SELECT_FIELDS =
  "id, company_id, owner_user_id, deliverable_name, brief_source_id, type_id, status_id, start_date, end_date, description, priority, position, completed_at, updated_at, created_at";

export const OPTION_SELECT_FIELDS =
  "id, company_id, owner_user_id, name, color, created_at";

export const STATUS_SELECT_FIELDS =
  "id, company_id, owner_user_id, name, color, created_at, position, is_complete";

export const PRIORITIES: {
  value: TaskPriority;
  label: string;
  flagClass: string;
  badgeClass: string;
  rank: number;
}[] = [
  {
    value: "urgent",
    label: "Urgent",
    flagClass: "text-red-600",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
    rank: 0,
  },
  {
    value: "high",
    label: "High",
    flagClass: "text-amber-500",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    rank: 1,
  },
  {
    value: "normal",
    label: "Normal",
    flagClass: "text-[var(--tm-2563eb)]",
    badgeClass: "bg-[var(--tm-eff6ff)] text-[var(--tm-2563eb)] border-[var(--tm-dbeafe)]",
    rank: 2,
  },
  {
    value: "low",
    label: "Low",
    flagClass: "text-slate-400",
    badgeClass: "bg-slate-50 text-slate-600 border-slate-200",
    rank: 3,
  },
];

export function getPriorityMeta(priority: TaskPriority | null | undefined) {
  return PRIORITIES.find((p) => p.value === priority) ?? null;
}

const OPTION_PALETTE = [
  "blue",
  "purple",
  "emerald",
  "amber",
  "rose",
  "indigo",
  "teal",
] as const;

export const STATUS_COLOR_CHOICES = [...OPTION_PALETTE];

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
    case "slate":
      return "bg-slate-50 text-slate-600 border-slate-200";
    default:
      return "bg-[var(--tm-eff6ff)] text-[var(--tm-2563eb)] border-[var(--tm-dbeafe)]";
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
    case "slate":
      return "bg-slate-400";
    default:
      return "bg-[var(--tm-2563eb)]";
  }
}

/** Hex values matching the dot classes, for charts. */
export function getOptionHex(color: string): string {
  switch (color) {
    case "indigo":
      return "#6366F1";
    case "emerald":
      return "#10B981";
    case "amber":
      return "#F59E0B";
    case "rose":
      return "#F43F5E";
    case "purple":
      return "#A855F7";
    case "teal":
      return "#14B8A6";
    case "slate":
      return "#94A3B8";
    default:
      return "#2563EB";
  }
}

/** Create a reusable option (Brief Source, Type, or Status) for a company. */
export async function createTaskOption(
  supabase: SupabaseClient,
  table: TaskOptionTable,
  companyId: string,
  userId: string,
  rawName: string,
  existingCount = 0,
  extra: Record<string, unknown> = {}
): Promise<{ data: TaskOption | null; error: string | null }> {
  const trimmed = rawName.trim();
  if (!trimmed) {
    return { data: null, error: "Name is required." };
  }

  const fields =
    table === "task_statuses" ? STATUS_SELECT_FIELDS : OPTION_SELECT_FIELDS;

  const { data: existing } = await supabase
    .from(table)
    .select(fields)
    .eq("company_id", companyId);

  const match = ((existing ?? []) as unknown as TaskOption[]).find(
    (item) => item.name.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (match) {
    return { data: match, error: null };
  }

  const color = OPTION_PALETTE[existingCount % OPTION_PALETTE.length];

  const insertRow: Record<string, unknown> = {
    company_id: companyId,
    owner_user_id: userId,
    name: trimmed,
    color,
    ...extra,
  };

  if (table === "task_statuses") {
    if (insertRow.position === undefined) insertRow.position = existingCount;
    if (insertRow.is_complete === undefined) {
      insertRow.is_complete = isFinishedStatusName(trimmed);
    }
    if (insertRow.is_complete && extra.color === undefined) {
      insertRow.color = "emerald";
    }
  }

  const { data, error } = await supabase
    .from(table)
    .insert(insertRow)
    .select(fields)
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: data as unknown as TaskOption, error: null };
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

  const fields =
    table === "task_statuses" ? STATUS_SELECT_FIELDS : OPTION_SELECT_FIELDS;

  const { data, error } = await supabase
    .from(table)
    .update({ name: trimmed })
    .eq("id", optionId)
    .select(fields)
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: data as unknown as TaskOption, error: null };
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

/** Preferred check: uses the status's is_complete flag, falls back to its name. */
export function isFinishedStatus(status?: TaskOption | null): boolean {
  if (!status) return false;
  if (typeof status.is_complete === "boolean" && status.is_complete) return true;
  return isFinishedStatusName(status.name);
}

/** Sort statuses for Board columns: by position, then name. */
export function sortStatuses(list: TaskOption[]): TaskOption[] {
  return [...list].sort(
    (a, b) =>
      (a.position ?? 0) - (b.position ?? 0) || a.name.localeCompare(b.name)
  );
}

/** Sort tasks for a Board column: manual position first, newest first as fallback. */
export function sortTasksByPosition(list: TaskItem[]): TaskItem[] {
  return [...list].sort((a, b) => {
    const pa = a.position ?? Number.MAX_SAFE_INTEGER;
    const pb = b.position ?? Number.MAX_SAFE_INTEGER;
    if (pa !== pb) return pa - pb;
    return b.created_at.localeCompare(a.created_at);
  });
}

/** Today's date as YYYY-MM-DD in the browser's local timezone. */
export function todayISO(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d + days);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mm}-${dd}`;
}

/** Due state of a task based on End Date. */
export function getDueState(
  task: TaskItem,
  isDone: boolean
): "overdue" | "today" | "soon" | "normal" | "none" {
  if (!task.end_date) return "none";
  if (isDone) return "normal";
  const today = todayISO();
  if (task.end_date < today) return "overdue";
  if (task.end_date === today) return "today";
  if (task.end_date <= addDaysISO(today, 3)) return "soon";
  return "normal";
}

/** Short human date: "Dec 3" or "Dec 3, 2025" if not this year. */
export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const sameYear = y === new Date().getFullYear();
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

export function formatLongDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Soft top-to-bottom gradient of an option's color, for Board columns / List groups. */
export function getStatusTint(color: string, strong = 0.16, soft = 0.04): string {
  const hex = getOptionHex(color).replace("#", "");
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `linear-gradient(180deg, rgba(${r}, ${g}, ${b}, ${strong}) 0%, rgba(${r}, ${g}, ${b}, ${soft}) 100%)`;
}
