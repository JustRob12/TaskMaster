import { CheckSquare } from "lucide-react";

interface LogoProps {
  className?: string;
  iconOnly?: boolean;
}

/** TaskMaster brand mark and wordmark. */
export function Logo({ className = "", iconOnly = false }: LogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--tm-2563eb)] text-white shadow-xs">
        <CheckSquare className="h-5 w-5" />
      </div>
      {!iconOnly && (
        <span className="text-lg font-semibold tracking-tight text-[var(--tm-0f172a)]">
          TaskMaster
        </span>
      )}
    </div>
  );
}
