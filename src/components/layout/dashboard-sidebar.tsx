"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Car, FilePlus2, Gavel, LayoutDashboard, WalletCards } from "lucide-react";
import { useLocale } from "@/i18n/context";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/brand/brand-logo";

export function DashboardSidebar() {
  const pathname = usePathname();
  const { locale } = useLocale();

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
    { href: "/dashboard/vehicles?status=draft", icon: Car, label: "المسودات" },
    { href: "/dashboard/vehicles?status=pending_review", icon: Car, label: "تحت المراجعة" },
    { href: "/dashboard/vehicles?status=approved", icon: Car, label: "المقبولة" },
    { href: "/dashboard/vehicles?status=rejected", icon: Car, label: "المرفوضة" },
    { href: "/my-bids", icon: Gavel, label: "مزايداتي" },
    { href: "/wallet", icon: WalletCards, label: "المحفظة" },
  ];

  return (
    <aside className="w-full shrink-0 border-e bg-card/95 lg:w-64">
      <div className="flex items-center gap-3 border-b p-5">
        <BrandLogo variant="icon" className="h-10 w-10" />
        <p className="text-sm font-black text-foreground">سياراتي</p>
      </div>
      <nav className="flex gap-1 overflow-x-auto p-3 lg:flex-col lg:p-4">
        {links.map((link) => {
          const active = link.href === "/dashboard"
            ? pathname === "/dashboard"
            : link.href === "/dashboard/vehicles/new"
              ? pathname.startsWith("/dashboard/vehicles/new")
              : link.href.startsWith("/dashboard/vehicles")
                ? pathname.startsWith("/dashboard/vehicles") && !pathname.startsWith("/dashboard/vehicles/new")
                : pathname === link.href;
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold whitespace-nowrap transition-colors",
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
