import type { Locale } from "@/types";
import { defaultLocale, getDictionary, isRtl } from "./config";
import type { Dictionary } from "./dictionaries/ar";
import { LOCALE_COOKIE } from "./server-cookie";

export { LOCALE_COOKIE };

export async function getServerLocale(): Promise<Locale> {
  return defaultLocale;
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
