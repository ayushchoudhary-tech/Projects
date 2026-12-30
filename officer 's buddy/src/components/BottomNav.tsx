"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Home", icon: "🏠", match: (p: string) => p === "/" },
  {
    href: "/dashboard",
    label: "Progress",
    icon: "📊",
    match: (p: string) => p.startsWith("/dashboard"),
  },
  {
    href: "/eligibility",
    label: "Exams",
    icon: "🎖️",
    match: (p: string) => p.startsWith("/eligibility"),
  },
  {
    href: "/syllabus",
    label: "Syllabus",
    icon: "📋",
    match: (p: string) => p.startsWith("/syllabus"),
  },
  {
    href: "/mock-tests",
    label: "Tests",
    icon: "📝",
    match: (p: string) => p.startsWith("/mock-tests"),
  },
  {
    href: "/ssb",
    label: "SSB",
    icon: "🎯",
    match: (p: string) => p.startsWith("/ssb"),
  },
  {
    href: "/resources",
    label: "Resources",
    icon: "📚",
    match: (p: string) => p.startsWith("/resources"),
  },
];

export default function BottomNav() {
  const pathname = usePathname();
  // Keep auth screens focused — no nav until the user is in the app flow.
  if (pathname === "/signup" || pathname === "/login") return null;

  return (
    <>
      {/* spacer so page content never hides behind the fixed bar */}
      <div className="h-16" aria-hidden />
      <nav className="fixed bottom-0 inset-x-0 z-50 border-t border-zinc-200 bg-white/95 backdrop-blur">
        <div className="max-w-md mx-auto grid grid-cols-7">
          {TABS.map((tab) => {
            const active = tab.match(pathname);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex flex-col items-center gap-0.5 py-2.5 text-[9px] font-semibold ${
                  active ? "text-emerald-800" : "text-zinc-400"
                }`}
              >
                <span className="text-lg leading-none" aria-hidden>
                  {tab.icon}
                </span>
                {tab.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
