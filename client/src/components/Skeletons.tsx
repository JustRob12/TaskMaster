import type { ReactNode } from "react";
import { ShellFallback } from "./ShellFallback";

/** Keeps the real sidebar, logo and header; only the page content shows a placeholder. */
function ShellSkeleton({ children }: { children: ReactNode }) {
  return <ShellFallback>{children}</ShellFallback>;
}

/** Skeletal rows for the 7-column Tasks table. */
export function TasksTableRowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <tr key={i} className="border-b border-[var(--tm-e2e8f0)] last:border-b-0">
          <td className="border-r border-[var(--tm-e2e8f0)] px-3 py-3">
            <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200" />
          </td>
          <td className="border-r border-[var(--tm-e2e8f0)] px-3 py-3">
            <div className="h-5 w-24 animate-pulse rounded-md bg-[var(--tm-eff6ff)]" />
          </td>
          <td className="border-r border-[var(--tm-e2e8f0)] px-3 py-3">
            <div className="h-5 w-20 animate-pulse rounded-md bg-slate-100" />
          </td>
          <td className="border-r border-[var(--tm-e2e8f0)] px-3 py-3">
            <div className="h-5 w-24 animate-pulse rounded-md bg-slate-100" />
          </td>
          <td className="border-r border-[var(--tm-e2e8f0)] px-3 py-3">
            <div className="h-5 w-16 animate-pulse rounded-md bg-slate-100" />
          </td>
          <td className="border-r border-[var(--tm-e2e8f0)] px-3 py-3">
            <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
          </td>
          <td className="px-3 py-3">
            <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
          </td>
        </tr>
      ))}
    </>
  );
}

/** Skeletal cards for mobile & tablet Tasks view. */
export function TasksCardListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-4 shadow-xs"
        >
          <div className="border-b border-[var(--tm-e2e8f0)] pb-3">
            <div className="h-5 w-2/3 animate-pulse rounded bg-slate-200" />
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((__, j) => (
              <div key={j} className="space-y-1.5">
                <div className="h-3 w-16 animate-pulse rounded bg-slate-100" />
                <div className="h-8 w-full animate-pulse rounded-lg bg-slate-100" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Skeletal loading state matching the My Tasks page layout. */
export function TasksSkeleton() {
  return (
    <ShellSkeleton>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="space-y-2">
          <div className="h-7 w-36 animate-pulse rounded-md bg-slate-200" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded-md bg-slate-100" />
        </div>

        <div className="flex flex-col gap-3 border-b border-[var(--tm-e2e8f0)] pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="h-6 w-28 animate-pulse rounded bg-slate-200" />
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-44 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-8 w-28 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-8 w-16 animate-pulse rounded-lg bg-blue-200" />
          </div>
        </div>

        <div className="lg:hidden">
          <TasksCardListSkeleton count={4} />
        </div>

        <div className="hidden lg:block rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] shadow-xs">
          <table className="w-full table-fixed border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)]">
                {Array.from({ length: 6 }).map((_, i) => (
                  <th
                    key={i}
                    className="border-r border-[var(--tm-e2e8f0)] px-3 py-3 last:border-r-0"
                  >
                    <div className="h-3.5 w-24 animate-pulse rounded bg-slate-200" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <TasksTableRowsSkeleton rows={5} />
            </tbody>
          </table>
        </div>
      </div>
    </ShellSkeleton>
  );
}

/** Skeletal loading state matching the Calendar page layout. */
export function CalendarSkeleton() {
  return (
    <ShellSkeleton>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="h-7 w-40 animate-pulse rounded-md bg-slate-200" />
            <div className="h-4 w-72 animate-pulse rounded-md bg-slate-100" />
          </div>
          <div className="h-9 w-56 animate-pulse rounded-lg bg-slate-200" />
        </div>

        <div className="rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-4 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div className="h-8 w-44 animate-pulse rounded-lg bg-slate-200" />
            <div className="h-8 w-36 animate-pulse rounded-lg bg-slate-100" />
          </div>
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 35 }).map((_, i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-f8fafc)]"
              />
            ))}
          </div>
        </div>
      </div>
    </ShellSkeleton>
  );
}

/** Skeletal loading state matching the Reports page layout. */
export function ReportsSkeleton() {
  return (
    <ShellSkeleton>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="space-y-2">
          <div className="h-7 w-40 animate-pulse rounded-md bg-slate-200" />
          <div className="h-4 w-80 animate-pulse rounded-md bg-slate-100" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-5 shadow-xs"
            />
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-48 animate-pulse rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-5 shadow-xs"
            />
          ))}
        </div>

        <div className="h-64 animate-pulse rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] shadow-xs" />
      </div>
    </ShellSkeleton>
  );
}
