"use client";

import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n/context";

export function LanguageSwitcher() {
  const { locale, toggleLocale } = useLocale();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={toggleLocale}
      className="min-w-14 font-extrabold"
    >
      {locale === "ar" ? "EN" : "ع"}
    </Button>
  );
}
