/** Platform display constants — Mazad Tar */

export const APP_NAME = "مزاد طار";
export const APP_NAME_EN = "Mazad Tar";
export const APP_TAGLINE_AR = "مزادات سيارات";
export const APP_TAGLINE_EN = "Vehicle auctions";

export const CURRENCY = "SAR" as const;

/**
 * Fallback default deposit only.
 * Runtime amount MUST come from platform_settings / auction_sessions.reservation_amount.
 * Do not use this for multi-auction math without reading the session deposit.
 */
export const DEFAULT_DEPOSIT_SAR_FALLBACK = 2500;

/** @deprecated Use session.reservation_amount or platform settings */
export const MIN_RESERVATION_PER_AUCTION_SAR = DEFAULT_DEPOSIT_SAR_FALLBACK;

export const STORAGE_BUCKETS = {
  vehicleImages: "vehicle-images",
  // Videos share the public vehicle-media bucket. File type and size are
  // validated separately by the application before upload.
  vehicleMedia: "vehicle-images",
  vehicleDocuments: "vehicle-documents",
} as const;

/**
 * Sum of deposits for concurrent auctions.
 * Prefer summing each session's reservation_amount when known.
 */
export function requiredReservedForAuctions(
  count: number,
  perAuction = DEFAULT_DEPOSIT_SAR_FALLBACK,
): number {
  const n = Math.max(0, Math.floor(count));
  return n * perAuction;
}

export function sumDepositAmounts(amounts: number[]): number {
  return amounts.reduce((a, b) => a + Number(b || 0), 0);
}
