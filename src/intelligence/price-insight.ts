import type { MarketplaceItem } from "@/domain/marketplace";
import type { PriceInsight } from "@/intelligence/types";

function quantile(values: number[], percentile: number) {
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * percentile;
  const lower = Math.floor(position); const fraction = position - lower;
  return sorted[lower + 1] == null ? sorted[lower] : sorted[lower] + fraction * (sorted[lower + 1] - sorted[lower]);
}

export function calculatePriceInsight(vehicle: MarketplaceItem, market: MarketplaceItem[]): PriceInsight {
  const priced = market.filter((item) => item.vehicleId !== vehicle.vehicleId && item.currentBid > 0);
  let comparable = priced.filter((item) => item.make === vehicle.make && item.model === vehicle.model && Math.abs(item.year - vehicle.year) <= 3);
  if (comparable.length < 3) comparable = priced.filter((item) => item.make === vehicle.make && item.bodyType === vehicle.bodyType && Math.abs(item.year - vehicle.year) <= 4);
  if (comparable.length < 3) comparable = priced.filter((item) => item.make === vehicle.make);
  const prices = comparable.map((item) => item.currentBid);
  if (!vehicle.currentBid || prices.length < 2) return { currentBid: vehicle.currentBid, estimatedLow: null, estimatedHigh: null, marketMedian: null, position: "insufficient-data", confidenceLevel: "low", comparableCount: prices.length, explanation: "لا توجد سيارات مشابهة كافية لعرض نطاق سعر مفيد حاليًا." };
  const low = Math.round(quantile(prices, 0.25)); const high = Math.round(quantile(prices, 0.75)); const median = Math.round(quantile(prices, 0.5));
  const position = vehicle.currentBid < low * 0.95 ? "below-market" : vehicle.currentBid > high * 1.05 ? "above-market" : "fair";
  const label = position === "below-market" ? "أقل من نطاق المزادات المشابهة" : position === "above-market" ? "أعلى من نطاق المزادات المشابهة" : "ضمن نطاق المزادات المشابهة";
  return { currentBid: vehicle.currentBid, estimatedLow: low, estimatedHigh: high, marketMedian: median, position, confidenceLevel: prices.length >= 8 ? "high" : prices.length >= 4 ? "medium" : "low", comparableCount: prices.length, explanation: `${label}. قارنّا السعر بالجزء الأوسط من أسعار ${prices.length} سيارة مشابهة، حتى لا تؤثر الحالات النادرة في النتيجة.` };
}
