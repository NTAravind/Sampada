"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function WorkspaceNav() {
  const pathname = usePathname();
  const isActive =
    pathname === "/productions" || pathname.startsWith("/productions/");

  return (
    <nav aria-label="Workspace navigation" className="min-w-0">
      <Link
        href="/productions"
        aria-current={isActive ? "page" : undefined}
        className={`inline-flex min-h-11 items-center border-b-2 px-1 text-sm font-semibold transition-colors duration-150 ${
          isActive
            ? "border-white text-white"
            : "border-transparent text-white/60 hover:text-white"
        }`}
      >
        Productions
      </Link>
    </nav>
  );
}
