import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./Logo";

interface AuthCardProps {
  title: string;
  subtitle: string;
  footerText: string;
  footerLinkText: string;
  footerLinkHref: string;
  children: ReactNode;
}

/** Centered authentication card with TaskMaster branding and mode switch link. */
export function AuthCard({
  title,
  subtitle,
  footerText,
  footerLinkText,
  footerLinkHref,
  children,
}: AuthCardProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-8 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <Logo />
          <h1 className="mt-6 text-2xl font-semibold tracking-tight text-[#0F172A]">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-[#64748B]">{subtitle}</p>
        </div>

        <div className="mt-8">{children}</div>

        <p className="mt-6 text-center text-sm text-[#64748B]">
          {footerText}{" "}
          <Link
            href={footerLinkHref}
            className="font-medium text-[#2563EB] hover:text-[#1D4ED8] hover:underline"
          >
            {footerLinkText}
          </Link>
        </p>
      </div>
    </div>
  );
}
