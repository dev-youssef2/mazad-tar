"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Car, Gavel, LayoutDashboard, Settings, Users, WalletCards } from "lucide-react";
import { useLocale } from "@/i18n/context";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/brand/brand-logo";

export function AdminSidebar() {
  const pathname = usePathname();
  const { locale, dict } = useLocale();

  const links = [
    {
      href: "/admin",
      icon: LayoutDashboard,
      label: locale === "ar" ? "نظرة عامة" : "Overview",
    },
    {
      href: "/admin/vehicles",
      icon: Car,
      label: locale === "ar" ? "مراجعة السيارات" : "Vehicle review",
    },
    { href: "/admin/auctions", icon: Gavel, label: locale === "ar" ? "المزادات" : "Auctions", pending: true },
    { href: "/admin/users", icon: Users, label: locale === "ar" ? "المستخدمون" : "Users", pending: true },
    { href: "/admin/wallet", icon: WalletCards, label: locale === "ar" ? "المحافظ" : "Wallets", pending: true },
    { href: "/admin/settings", icon: Settings, label: locale === "ar" ? "الإعدادات" : "Settings", pending: true },
  ];

  return (
    <aside className="w-full shrink-0 border-e bg-card lg:w-60">
      <div className="flex items-center gap-2 border-b p-4">
        <BrandLogo variant="icon" className="h-9 w-9 rounded-lg" />
        <p className="text-sm font-black text-primary">{dict.pages.adminTitle}</p>
      </div>
      <nav className="flex gap-1 overflow-x-auto p-3 lg:flex-col">
        {links.map((link) => {
          const active =
            link.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(link.href);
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
              {link.pending ? (
                <span className="ms-auto rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                  {locale === "ar" ? "قريبًا" : "Soon"}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
