import type { Locale } from "@/types";

export function formatSar(amount: number, locale: Locale = "ar") {
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en-SA", {
    style: "currency",
    currency: "SAR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(value: number, locale: Locale = "ar") {
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en").format(value);
}

/** Compact remaining / until time for auction cards */
export function formatCountdown(
  targetIso: string,
  locale: Locale,
  labels: { h: string; m: string; d: string; ended: string },
): string {
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0) return labels.ended;

  const totalMin = Math.floor(diff / 60000);
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const mins = totalMin % 60;

  if (days > 0) {
    return locale === "ar"
      ? `${days}${labels.d} ${hours}${labels.h}`
      : `${days}${labels.d} ${hours}${labels.h}`;
  }
  if (hours > 0) {
    return `${hours}${labels.h} ${mins}${labels.m}`;
  }
  return `${mins}${labels.m}`;
}
