"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Grid3X3, LayoutGrid, LogOut, ReceiptText, SlidersHorizontal, Target } from "lucide-react";
import { logoutAction } from "@/app/(auth)/actions";
import { DayslipMark } from "@/components/MotionPrimitives";

const NAV_ITEMS = [
  {
    href: "/journals",
    label: "Grids",
    icon: Grid3X3,
    bg: "bg-[#FFF3B0]",
    border: "border-[#F6E284]",
  },
  {
    href: "/journals/challenges",
    label: "Challenges",
    icon: Target,
    bg: "bg-[#FCE2CE]",
    border: "border-[#F6CAA9]",
  },
  {
    href: "/journals/receipts",
    label: "Receipts",
    icon: ReceiptText,
    bg: "bg-[#FBDCE2]",
    border: "border-[#F5C3CE]",
  },
  {
    href: "/journals/widgets",
    label: "Widgets",
    icon: LayoutGrid,
    bg: "bg-[#D8EFE0]",
    border: "border-[#BAE1C8]",
  },
  {
    href: "/journals/settings",
    label: "Settings",
    icon: SlidersHorizontal,
    bg: "bg-[#D8EAF8]",
    border: "border-[#B9D9F2]",
  },
] as const;

function getInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "D";
  return Array.from(trimmed)[0]?.toUpperCase() || "D";
}

export function JournalsNav({ userName }: { userName: string }) {
  const pathname = usePathname();
  const initial = getInitial(userName);

  return (
    <header className="w-full max-w-[1440px] mx-auto px-4 sm:px-7 pt-4 sm:pt-5">
      <div className="flex items-end justify-between gap-3 border-b border-[#C9BFAE] pb-0">
        <div className="flex items-end gap-6 lg:gap-8 min-w-0">
          {/* Minimal Stationery Logo */}
          <Link href="/journals" className="pb-3 shrink-0">
            <DayslipMark subtitle="desk & thermal journal" />
          </Link>

          {/* 4 Pastel Sticky Index Tabs (Desktop >= 1024px, always flush with border-b) */}
          <nav aria-label="Desk navigation" className="hidden lg:block">
            <div className="flex items-end gap-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/journals"
                    ? pathname === "/journals"
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`index-tab text-[#231F20] ${item.bg} ${item.border} ${
                      active ? "index-tab-active" : "index-tab-inactive"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>

        {/* User Pill & Sign Out */}
        <div className="flex items-center gap-2.5 pb-2.5 shrink-0">
          <div
            title={userName}
            className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-[#FFFDF8] border border-[#C9BFAE] max-w-[180px]"
          >
            <span className="w-6 h-6 rounded-full bg-[#A64420] text-white text-[12px] font-semibold flex items-center justify-center shrink-0">
              {initial}
            </span>
            <span className="text-[12px] font-semibold text-[#231F20] truncate">
              {userName}
            </span>
          </div>

          <form action={logoutAction}>
            <button
              type="submit"
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-full bg-[#FFFDF8] text-[#231F20] border border-[#C9BFAE] text-[12px] font-semibold hover:bg-[#EFE7DA] stamp-press cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </form>
        </div>
      </div>

      {/* Mobile & Tablet Pastel Index Tab Strip */}
      <nav
        aria-label="Mobile desk navigation"
        className="grid grid-cols-5 gap-1 sm:gap-2 pt-2.5 lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/journals"
              ? pathname === "/journals"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`min-h-[44px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 py-2 px-1.5 rounded-[6px] border text-[11px] sm:text-[13px] font-semibold text-[#231F20] stamp-press ${item.bg} ${
                active
                  ? "border-[#231F20] shadow-[0_1px_2px_rgba(35,31,32,0.12)]"
                  : `${item.border} opacity-85`
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
