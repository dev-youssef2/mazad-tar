"use client";

import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";
import type { Locale } from "@/types";
import { LocaleProvider } from "@/i18n/context";
import { AuthProvider } from "@/components/providers/auth-provider";

export function AppProviders({
  children,
  initialLocale,
}: {
  children: ReactNode;
  initialLocale: Locale;
}) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      disableTransitionOnChange
    >
      <LocaleProvider initialLocale={initialLocale}>
        <AuthProvider>{children}</AuthProvider>
      </LocaleProvider>
    </ThemeProvider>
  );
}
