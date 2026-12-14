"use client";

import { roleHasCapability, type ProductionRole } from "@sampada/types";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navigationItems = [
  {
    href: "",
    label: "Overview",
    capability: "production.read" as const,
  },
  {
    href: "/crew",
    label: "Crew",
    capability: "crew.read" as const,
    alternateCapability: "crew.self.read" as const,
  },
  {
    href: "/tasks",
    label: "Tasks",
    capability: "tasks.read" as const,
    alternateCapability: "tasks.assigned.read" as const,
  },
  {
    href: "/casting",
    label: "Casting",
    capability: "casting.read" as const,
  },
  {
    href: "/scenes",
    label: "Scenes",
    capability: "scenes.read" as const,
  },
  {
    href: "/shots",
    label: "Shooting",
    capability: "shooting.read" as const,
  },
  {
    href: "/edit",
    label: "Edit",
    capability: "edit.read" as const,
  },
  {
    href: "/budget",
    label: "Budget",
    capability: "budgets.read" as const,
  },
  {
    href: "/expenses",
    label: "Expenses",
    capability: "expenses.submit" as const,
  },
  {
    href: "/moodboards",
    label: "Moodboards",
    capability: "moodboards.read" as const,
  },
  {
    href: "/channels",
    label: "Channels",
    capability: "channels.read" as const,
  },
  {
    href: "/notifications",
    label: "Notifications",
    capability: "channels.read" as const,
  },
  {
    href: "/call-sheets",
    label: "Call sheets",
    capability: "schedules.read" as const,
    alternateCapability: "schedules.assigned.read" as const,
  },
];

export function ProductionManagementNav({
  productionId,
  role,
}: {
  productionId: string;
  role: ProductionRole;
}) {
  const pathname = usePathname();
  const basePath = `/productions/${productionId}`;
  const visibleItems = navigationItems.filter(
    (item) =>
      roleHasCapability(role, item.capability) ||
      (item.alternateCapability !== undefined &&
        roleHasCapability(role, item.alternateCapability)),
  );

  return (
    <nav
      aria-label="Production management navigation"
      className="border-y border-white/15"
    >
      <ul className="-mx-2 flex snap-x gap-1 overflow-x-auto px-2 py-2">
        {visibleItems.map((item) => {
          const href = `${basePath}${item.href}`;
          const isActive =
            item.href === ""
              ? pathname === basePath
              : pathname === href || pathname.startsWith(`${href}/`);

          return (
            <li className="snap-start" key={item.href}>
              <Link
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-semibold transition-colors duration-150 ${
                  isActive
                    ? "border-white text-white"
                    : "border-transparent text-white/55 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
