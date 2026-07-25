"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Car, FilePlus2, LayoutDashboard } from "lucide-react";
import { useLocale } from "@/i18n/context";
import { cn } from "@/lib/utils";

export function DashboardSidebar() {
  const pathname = usePathname();
  const { locale, dict } = useLocale();

  const links = [
    {
      href: "/dashboard",
      icon: LayoutDashboard,
      label: locale === "ar" ? "نظرة عامة" : "Overview",
    },
    {
      href: "/dashboard/vehicles",
      icon: Car,
      label: locale === "ar" ? "سياراتي" : "My vehicles",
    },
    {
      href: "/dashboard/vehicles/new",
      icon: FilePlus2,
      label: locale === "ar" ? "أضف سيارة" : "Add vehicle",
    },
  ];

  return (
    <aside className="w-full shrink-0 border-e bg-card lg:w-56">
      <div className="border-b p-4">
        <p className="text-sm font-black text-primary">
          {dict.pages.dashboardTitle}
        </p>
      </div>
      <nav className="flex gap-1 overflow-x-auto p-3 lg:flex-col">
        {links.map((link) => {
          const active =
            link.href === "/dashboard"
              ? pathname === "/dashboard"
              : link.href === "/dashboard/vehicles/new"
                ? pathname.startsWith("/dashboard/vehicles/new")
                : pathname.startsWith("/dashboard/vehicles") &&
                  !pathname.startsWith("/dashboard/vehicles/new");
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold whitespace-nowrap",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {link.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
