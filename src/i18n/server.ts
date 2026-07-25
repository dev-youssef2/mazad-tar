import { cookies } from "next/headers";
import type { Locale } from "@/types";
import { defaultLocale, getDictionary, isRtl } from "./config";
import type { Dictionary } from "./dictionaries/ar";
import { LOCALE_COOKIE } from "./server-cookie";

export { LOCALE_COOKIE };

export async function getServerLocale(): Promise<Locale> {
  const jar = await cookies();
  const raw = jar.get(LOCALE_COOKIE)?.value;
  return raw === "en" || raw === "ar" ? raw : defaultLocale;
}

export async function getServerI18n(): Promise<{
  locale: Locale;
  dict: Dictionary;
  dir: "rtl" | "ltr";
}> {
  const locale = await getServerLocale();
  return {
    locale,
    dict: getDictionary(locale),
    dir: isRtl(locale) ? "rtl" : "ltr",
  };
}
