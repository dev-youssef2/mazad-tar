import type { MarketplaceItem } from "@/domain/marketplace";
import type { RecommendationGroup } from "@/intelligence/types";

type SoldVehicle = { id: string; title: string; make: string; model: string; year: number; city: string };

export function calculateRecommendations(vehicle: MarketplaceItem, market: MarketplaceItem[], sold: SoldVehicle[]): RecommendationGroup {
  const available = market.filter((item) => item.vehicleId !== vehicle.vehicleId);
  const similarity = (item: MarketplaceItem) => (item.make === vehicle.make ? 5 : 0) + (item.model === vehicle.model ? 5 : 0) + (item.bodyType === vehicle.bodyType ? 3 : 0) + Math.max(0, 3 - Math.abs(item.year - vehicle.year));
  const similarVehicles = [...available].sort((a, b) => similarity(b) - similarity(a)).filter((item) => similarity(item) >= 4).slice(0, 4);
  const comparablePrices = available.filter((item) => item.make === vehicle.make && item.currentBid > 0).map((item) => item.currentBid).sort((a, b) => a - b);
  const median = comparablePrices.length ? comparablePrices[Math.floor(comparablePrices.length / 2)] : null;
  const betterValue = [...available].filter((item) => item.currentBid > 0 && (median == null || item.currentBid <= median) && (item.make === vehicle.make || item.bodyType === vehicle.bodyType)).sort((a, b) => a.currentBid - b.currentBid).slice(0, 4);
  const recentlySoldSimilar = sold.filter((item) => item.make === vehicle.make && (item.model === vehicle.model || Math.abs(item.year - vehicle.year) <= 3)).slice(0, 4);
  return { similarVehicles, betterValue, recentlySoldSimilar };
}
