"use client";

import { COMPANY_SELECT_FIELDS, type Company } from "@/lib/companies";
import { createClient } from "@/lib/supabase/client";
import {
  OPTION_SELECT_FIELDS,
  STATUS_SELECT_FIELDS,
  TASK_SELECT_FIELDS,
  type TaskItem,
  type TaskOption,
} from "@/lib/tasks";

/**
 * In-browser cache shared by My Tasks, Reports and Calendar.
 * Pages render instantly from it when switching, then refresh quietly in the background.
 * Lives only in the browser tab (never on the server), so it is never shared between users.
 */

export interface CompanyData {
  briefSources: TaskOption[];
  taskTypes: TaskOption[];
  taskStatuses: TaskOption[];
  tasks: TaskItem[];
  fetchedAt: number;
}

export interface CompanyDataResult {
  data: CompanyData | null;
  companies: Company[] | null;
  error: string | null;
}

const isBrowser = typeof window !== "undefined";
const dataCache = new Map<string, CompanyData>();
const inflight = new Map<string, Promise<CompanyDataResult>>();
let companiesCache: Company[] | null = null;

/** Data younger than this is considered fresh enough to skip a background refresh. */
const FRESH_MS = 15_000;

export function getCachedCompanyData(companyId: string): CompanyData | null {
  if (!isBrowser || !companyId) return null;
  return dataCache.get(companyId) ?? null;
}

export function getCachedCompanies(): Company[] | null {
  return isBrowser ? companiesCache : null;
}

export function isCompanyDataFresh(companyId: string): boolean {
  const entry = getCachedCompanyData(companyId);
  return Boolean(entry && Date.now() - entry.fetchedAt < FRESH_MS);
}

/** Keep the cache in sync after local edits (create/update/delete). */
export function setCachedCompanyData(
  companyId: string,
  patch: Partial<Omit<CompanyData, "fetchedAt">>
) {
  if (!isBrowser || !companyId) return;
  const prev = dataCache.get(companyId);
  dataCache.set(companyId, {
    briefSources: patch.briefSources ?? prev?.briefSources ?? [],
    taskTypes: patch.taskTypes ?? prev?.taskTypes ?? [],
    taskStatuses: patch.taskStatuses ?? prev?.taskStatuses ?? [],
    tasks: patch.tasks ?? prev?.tasks ?? [],
    fetchedAt: prev?.fetchedAt ?? Date.now(),
  });
}

export function setCachedCompanies(companies: Company[]) {
  if (isBrowser) companiesCache = companies;
}

/** Resolve which company should be active (last used, else first). Browser only. */
export function resolveActiveCompanyId(companies: Company[], storageKey: string): string {
  if (!isBrowser || companies.length === 0) return companies[0]?.id ?? "";
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored && companies.some((c) => c.id === stored)) return stored;
  } catch {
    /* storage unavailable */
  }
  return companies[0].id;
}

/** Fetch everything a page needs for one company. Concurrent calls share one request. */
export function fetchCompanyData(companyId: string): Promise<CompanyDataResult> {
  const existing = inflight.get(companyId);
  if (existing) return existing;

  const request = (async (): Promise<CompanyDataResult> => {
    const supabase = createClient();
    const [companiesRes, sourcesRes, typesRes, statusesRes, tasksRes] = await Promise.all([
      supabase.from("companies").select(COMPANY_SELECT_FIELDS).order("created_at", { ascending: true }),
      supabase.from("brief_sources").select(OPTION_SELECT_FIELDS).eq("company_id", companyId).order("name", { ascending: true }),
      supabase.from("task_types").select(OPTION_SELECT_FIELDS).eq("company_id", companyId).order("name", { ascending: true }),
      supabase
        .from("task_statuses")
        .select(STATUS_SELECT_FIELDS)
        .eq("company_id", companyId)
        .order("position", { ascending: true })
        .order("name", { ascending: true }),
      supabase.from("tasks").select(TASK_SELECT_FIELDS).eq("company_id", companyId).order("created_at", { ascending: false }),
    ]);

    const companies = companiesRes.error ? null : ((companiesRes.data ?? []) as Company[]);
    if (companies) setCachedCompanies(companies);

    const firstError = sourcesRes.error || typesRes.error || statusesRes.error || tasksRes.error;
    if (firstError) {
      const hint = /column .* does not exist/i.test(firstError.message)
        ? " — run supabase/upgrade_board_and_reports.sql in the Supabase SQL Editor."
        : "";
      return { data: null, companies, error: firstError.message + hint };
    }

    const data: CompanyData = {
      briefSources: (sourcesRes.data ?? []) as TaskOption[],
      taskTypes: (typesRes.data ?? []) as TaskOption[],
      taskStatuses: (statusesRes.data ?? []) as unknown as TaskOption[],
      tasks: (tasksRes.data ?? []) as unknown as TaskItem[],
      fetchedAt: Date.now(),
    };
    dataCache.set(companyId, data);
    return { data, companies, error: null };
  })().finally(() => {
    inflight.delete(companyId);
  });

  inflight.set(companyId, request);
  return request;
}

/** Warm the cache without waiting (e.g. when hovering a nav link). */
export function prefetchCompanyData(companyId: string) {
  if (!isBrowser || !companyId || isCompanyDataFresh(companyId) || inflight.has(companyId)) return;
  void fetchCompanyData(companyId);
}
