"use client";

import { useSyncExternalStore } from "react";
import type { Company } from "@/lib/companies";

/* ---------- Last-rendered shell (so loading screens keep the real sidebar + header) ---------- */

export interface RememberedShell {
  userName: string | null;
  userEmail: string | null;
  companies: Company[];
  activeCompanyId: string;
}

// Module state only ever written from effects, i.e. in the browser — never shared on the server.
let remembered: RememberedShell | null = null;

export function rememberShell(info: RememberedShell) {
  remembered = info;
}

export function getRememberedShell(): RememberedShell | null {
  return typeof window === "undefined" ? null : remembered;
}

/* ---------- Collapsible sidebar preference ---------- */

const COLLAPSED_KEY = "sidebarCollapsed";
const EVENT = "taskmaster:sidebar";

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function useSidebarCollapsed(): [boolean, (next: boolean) => void] {
  const collapsed = useSyncExternalStore(subscribe, readCollapsed, () => false);
  function setCollapsed(next: boolean) {
    try {
      localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
    window.dispatchEvent(new Event(EVENT));
  }
  return [collapsed, setCollapsed];
}

/* ---------- Page titles ---------- */

export const PAGE_TITLES: Record<string, string> = {
  "/tasks": "My Tasks",
  "/reports": "Reports",
  "/calendar": "Calendar",
};
