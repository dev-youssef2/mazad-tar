"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gavel, Menu, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/i18n/context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useAuth } from "@/components/providers/auth-provider";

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

  const links = [
    { href: "/", label: dict.nav.home },
    { href: "/auctions", label: dict.nav.auctions },
    { href: "/submit-vehicle", label: dict.nav.submit },
    { href: "/wallet", label: dict.nav.wallet },
    { href: "/how-it-works", label: dict.nav.how },
    { href: "/services", label: dict.nav.services },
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
    <header className="sticky top-0 z-50 border-b bg-card">
      <Container className="flex h-14 items-center justify-between gap-3 sm:h-16">
        <Link
          href="/"
          prefetch
          className="group flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground sm:h-10 sm:w-10">
            <Gavel className="h-5 w-5" aria-hidden />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-base font-black tracking-tight sm:text-lg">
              {dict.brand}
            </span>
            <span className="mt-0.5 hidden text-[0.65rem] font-medium text-muted-foreground sm:block">
              {dict.tagline}
            </span>
          </span>
        </Link>

        <nav
          className="hidden items-center gap-0.5 lg:flex"
          aria-label={dict.nav.mainNav}
        >
          {links.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
            <Link
              key={link.href}
              href={link.href}
              prefetch
              className={cn(
                "relative rounded-lg px-3 py-2 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
              aria-current={active ? "page" : undefined}
            >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-1.5">
          <ThemeToggle />
          <LanguageSwitcher />
          {!authLoading && user ? (
            <>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="hidden md:inline-flex"
              >
                <Link href="/profile">{dict.nav.profile}</Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="hidden md:inline-flex"
                onClick={() => void handleLogout()}
              >
                {dict.auth.logout}
              </Button>
            </>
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
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? dict.nav.closeMenu : dict.nav.openMenu}
            aria-expanded={open}
            aria-controls={menuId}
          >
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
          </Button>
        </div>
      </Container>

      {open ? (
        <div
          id={menuId}
          className="border-t bg-card lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={dict.nav.mainNav}
        >
          <Container className="flex flex-col gap-1 py-3">
            <nav className="flex flex-col gap-0.5" aria-label={dict.nav.mainNav}>
              {links.map((link) => {
                const active =
                  link.href === "/"
                    ? pathname === "/"
                    : pathname === link.href ||
                      pathname.startsWith(`${link.href}/`);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "rounded-xl px-3 py-3 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "bg-primary/10 text-primary"
                        : "text-foreground hover:bg-secondary",
                    )}
                    aria-current={active ? "page" : undefined}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {user ? (
                <>
                  <Button asChild variant="outline">
                    <Link href="/profile" onClick={() => setOpen(false)}>
                      {dict.nav.profile}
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
            <div className="mt-1 grid grid-cols-2 gap-1 text-sm">
              {(
                [
                  ["/profile", dict.nav.profile],
                  ["/my-bids", dict.nav.myBids],
                  ["/dashboard", dict.nav.dashboard],
                  ["/admin", dict.nav.admin],
                ] as const
              ).map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {label}
                </Link>
              ))}
            </div>
          </Container>
        </div>
      ) : null}
    </header>
  );
}
