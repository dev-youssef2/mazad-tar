import type { MarketplaceItem } from "@/domain/marketplace";
import type { MarketInsights, ModelMarketInsight } from "@/intelligence/types";

function median(values: number[]) { const sorted = [...values].sort((a, b) => a - b); const middle = Math.floor(sorted.length / 2); return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2; }

export function calculateMarketInsights(items: MarketplaceItem[]): MarketInsights {
  const groups = new Map<string, MarketplaceItem[]>();
  for (const item of items) { const key = `${item.make}\u0000${item.model}`; groups.set(key, [...(groups.get(key) ?? []), item]); }
  const models: ModelMarketInsight[] = [...groups.values()].map((entries) => {
    const prices = entries.map((item) => item.currentBid).filter((value) => value > 0);
    const activity = entries.reduce((sum, item) => sum + item.bidCount + item.participantCount * 2, 0) / entries.length;
    const durations = entries.map((item) => Math.max(0, (Date.parse(item.endsAt) - Date.parse(item.startsAt)) / 3_600_000));
    const demandLevel: ModelMarketInsight["demandLevel"] = activity >= 16 ? "high" : activity >= 6 ? "medium" : "low";
    return { make: entries[0].make, model: entries[0].model, averagePrice: prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0, medianPrice: prices.length ? Math.round(median(prices)) : 0, averageAuctionHours: Math.round(durations.reduce((a, b) => a + b, 0) / durations.length), demandLevel, sampleSize: entries.length };
  }).sort((a, b) => b.sampleSize - a.sampleSize);
  const makes = new Map<string, { listings: number; activity: number }>();
  for (const item of items) { const current = makes.get(item.make) ?? { listings: 0, activity: 0 }; current.listings += 1; current.activity += item.bidCount + item.participantCount; makes.set(item.make, current); }
  const popularMakes = [...makes].map(([make, value]) => ({ make, ...value })).sort((a, b) => b.activity - a.activity || b.listings - a.listings).slice(0, 8);
  return { generatedAt: new Date().toISOString(), popularMakes, models };
}
