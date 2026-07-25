import type { Locale } from "@/types";
import { ar } from "./dictionaries/ar";
import { en } from "./dictionaries/en";

export const defaultLocale: Locale = "ar";
export const locales: Locale[] = ["ar", "en"];

export function getDictionary(locale: Locale) {
  return locale === "en" ? en : ar;
}

export function isRtl(locale: Locale) {
  return locale === "ar";
}
