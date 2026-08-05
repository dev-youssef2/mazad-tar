"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, Bell, ChevronDown, Gavel, Heart, Menu, Plus, UserRound, WalletCards, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/i18n/context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useAuth } from "@/components/providers/auth-provider";
import { BrandLogo } from "@/components/brand/brand-logo";

export function SiteHeader() {
  const { dict } = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading: authLoading, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const menuId = useId();

  async function handleLogout() {
    await signOut();
    router.refresh();
    router.push("/");
  }

  const links: Array<{ href: string | null; label: string; comingSoon?: boolean }> = [
    { href: "/", label: "الرئيسية" },
    { href: "/auctions?status=live", label: "المزادات المباشرة" },
    { href: "/auctions?status=upcoming", label: "المزادات القادمة" },
    { href: null, label: "سوق السيارات الجاهزة", comingSoon: true },
  ];

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/90 shadow-[0_8px_32px_-24px_rgba(15,23,42,0.32)] backdrop-blur-xl transition-colors duration-300 supports-[backdrop-filter]:bg-background/80">
      <Container className="flex h-[4.5rem] items-center justify-between gap-3 px-4 sm:h-20 sm:px-6 lg:px-8">
        <Link
          href="/"
          prefetch
          className="group flex shrink-0 items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <BrandLogo priority className="h-14 w-[148px] transition-transform duration-300 group-hover:scale-[1.02] sm:h-16 sm:w-[178px]" />
        </Link>

        <nav
          className="hidden items-center gap-1.5 xl:flex"
          aria-label={dict.nav.mainNav}
        >
          {links.map((link) => {
            const active =
              link.comingSoon
                ? false
                : link.href === "/"
                  ? pathname === "/"
                  : link.href?.startsWith("/auctions")
                    ? pathname.startsWith("/auctions")
                    : pathname === link.href || pathname.startsWith(`${link.href}/`);
            if (link.comingSoon) {
              return (
                <span
                  key={link.label}
                  className="rounded-full px-4 py-2 text-sm font-bold tracking-tight text-muted-foreground/70"
                  aria-disabled="true"
                >
                  {link.label}
                  <span className="ml-2 rounded-full bg-secondary px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">
                    قريبًا
                  </span>
                </span>
              );
            }
            return (
              <Link
                key={link.href}
                href={link.href ?? "/"}
                prefetch
                className={cn(
                  "relative rounded-full px-4 py-2 text-sm font-bold tracking-tight transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-primary/10 text-primary shadow-[inset_0_0_0_1px_rgba(15,118,110,0.16)]"
                    : "text-muted-foreground hover:-translate-y-0.5 hover:bg-secondary hover:text-foreground",
                )}
                aria-current={active ? "page" : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-1.5">
          <div className="hidden items-center gap-1 rounded-full border border-border/60 bg-card/70 p-1 shadow-sm sm:flex">
          <Button asChild variant="ghost" size="icon" className="rounded-full"><Link href="/compare" aria-label="مقارنة السيارات" title="مقارنة السيارات"><ArrowLeftRight /></Link></Button>
          <Button asChild variant="ghost" size="icon" className="rounded-full"><Link href="/favorites" aria-label={dict.nav.favorites} title={dict.nav.favorites}><Heart /></Link></Button>
          <Button asChild variant="ghost" size="icon" className="relative rounded-full"><Link href="/notifications" aria-label="الإشعارات" title="الإشعارات"><Bell /><span className="absolute end-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-background bg-live" aria-label="إشعارات جديدة" /></Link></Button>
          </div>
          <ThemeToggle />
          {!authLoading && user ? (
            <details className="group relative hidden xl:block">
              <summary className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-xl border border-border/70 bg-card px-3 text-sm font-bold shadow-sm transition hover:border-primary/25 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <UserRound className="size-4 text-primary" /> حسابي <ChevronDown className="size-3.5 text-muted-foreground transition group-open:rotate-180" />
              </summary>
              <div className="absolute end-0 top-[calc(100%+.6rem)] z-50 w-56 overflow-hidden rounded-2xl border border-border/70 bg-card p-2 shadow-xl">
                {[["/dashboard", "سياراتي", UserRound], ["/my-bids", "مزايداتي", Gavel], ["/wallet", "المحفظة", WalletCards], ["/profile", "الملف الشخصي", UserRound]] .map(([href, label, Icon]) => <Link key={String(href)} href={String(href)} className={cn("flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold transition hover:bg-secondary", pathname === href && "bg-primary/10 text-primary")}><Icon className="size-4" />{String(label)}</Link>)}
                <div className="my-1 border-t" />
                <button type="button" onClick={() => void handleLogout()} className="flex min-h-11 w-full items-center rounded-xl px-3 text-start text-sm font-bold text-muted-foreground transition hover:bg-secondary hover:text-foreground">{dict.auth.logout}</button>
              </div>
            </details>
          ) : (
            <>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="hidden md:inline-flex"
              >
                <Link href="/login">{dict.nav.login}</Link>
              </Button>
              <Button asChild size="sm" className="hidden md:inline-flex">
                <Link href="/register">{dict.nav.register}</Link>
              </Button>
            </>
          )}
          <Button asChild size="sm" variant="accent" className="hidden border border-amber-300/50 bg-gradient-to-l from-accent to-amber-400 xl:inline-flex hover:-translate-y-0.5 hover:brightness-105 shadow-[0_16px_38px_-16px_hsl(var(--accent)/0.62)]"><Link href="/submit-vehicle"><Plus /> اعرض سيارتك للمزاد</Link></Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="xl:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? dict.nav.closeMenu : dict.nav.openMenu}
            aria-expanded={open}
            aria-controls={menuId}
          >
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
          </Button>
        </div>
      </Container>

      <div
        id={menuId}
        className={cn(
          "overflow-hidden border-t bg-card/95 transition-all duration-300 xl:hidden",
          open ? "max-h-[44rem] opacity-100" : "max-h-0 opacity-0 pointer-events-none",
        )}
        role="dialog"
        aria-modal="true"
        aria-label={dict.nav.mainNav}
      >
        <Container className="flex flex-col gap-3 py-3">
          <nav className="flex flex-col gap-2" aria-label={dict.nav.mainNav}>
            {links.map((link) => {
              const active =
                link.comingSoon
                  ? false
                  : link.href === "/"
                    ? pathname === "/"
                    : link.href?.startsWith("/auctions")
                      ? pathname.startsWith("/auctions")
                      : pathname === link.href || pathname.startsWith(`${link.href}/`);
              if (link.comingSoon) {
                return (
                  <div
                    key={link.label}
                    className="flex items-center justify-between rounded-2xl border border-border/70 bg-background/80 px-3 py-3 text-sm font-bold text-muted-foreground/70"
                  >
                    <span>{link.label}</span>
                    <span className="rounded-full bg-secondary px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">
                      قريبًا
                    </span>
                  </div>
                );
              }
              return (
                <Link
                  key={link.href}
                  href={link.href ?? "/"}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "rounded-2xl border px-3 py-3 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-primary/25 bg-primary/10 text-primary"
                      : "border-border/70 bg-background/80 text-foreground hover:bg-secondary",
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  {link.label}
                </Link>
              );
            })}
            <Link href="/submit-vehicle" onClick={() => setOpen(false)} className="rounded-xl border border-amber-300/50 bg-gradient-to-l from-accent to-amber-400 px-3 py-3 text-center text-sm font-bold text-accent-foreground shadow-md transition hover:brightness-105">اعرض سيارتك في المزاد</Link>
          </nav>
          <div className="grid grid-cols-2 gap-2">
            {user ? (
              <>
                <Button asChild variant="outline">
                  <Link href="/dashboard" onClick={() => setOpen(false)}>
                    سياراتي
                  </Link>
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    void handleLogout();
                  }}
                >
                  {dict.auth.logout}
                </Button>
              </>
            ) : (
              <>
                <Button asChild variant="outline">
                  <Link href="/login" onClick={() => setOpen(false)}>
                    {dict.nav.login}
                  </Link>
                </Button>
                <Button asChild>
                  <Link href="/register" onClick={() => setOpen(false)}>
                    {dict.nav.register}
                  </Link>
                </Button>
              </>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {(
              [
                ["/favorites", dict.nav.favorites],
                ["/notifications", "الإشعارات"],
                ["/profile", "الحساب"],
                ["/compare", "المقارنة"],
                ["/my-bids", "مزايداتي"],
                ["/wallet", "المحفظة"],
              ] as const
            ).map(([href, label]) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className="rounded-2xl border border-border/70 bg-background/70 px-3 py-2.5 text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {label}
              </Link>
            ))}
          </div>
        </Container>
      </div>
    </header>
  );
}
