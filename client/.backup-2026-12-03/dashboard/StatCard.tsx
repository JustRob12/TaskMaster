import type { ReactNode } from "react";

interface StatCardProps {
  label: string;
  value: number | string;
  icon: ReactNode;
}

/** Summary metric card displayed on the dashboard. */
export function StatCard({ label, value, icon }: StatCardProps) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#64748B]">{label}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-[#0F172A]">
            {value}
          </p>
        </div>
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
          {icon}
        </div>
      </div>
    </div>
  );
}
