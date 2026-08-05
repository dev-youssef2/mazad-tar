import type { AppSupabaseClient } from "@/lib/supabase/types";
import type { MarketplaceItem } from "@/domain/marketplace";
import type { VehicleIntelligenceBundle, VehicleIntelligenceEvidence } from "@/intelligence/types";
import { intelligenceRepository } from "@/repositories/intelligence-repository";
import { calculateVehicleTrustScore } from "@/intelligence/trust-score";
import { buildBuyerConfidencePanel } from "@/intelligence/confidence-panel";
import { ruleBasedVehicleSummary } from "@/intelligence/vehicle-summary";
import { calculatePriceInsight } from "@/intelligence/price-insight";
import { calculateSellerReputation } from "@/intelligence/seller-reputation";
import { calculateAuctionActivity } from "@/intelligence/auction-activity";
import { calculateReviewIndicators } from "@/intelligence/review-indicators";
import { calculateRecommendations } from "@/intelligence/recommendations";
import { calculateMarketInsights } from "@/intelligence/market-insights";

const bundleCache = new Map<string, { expiresAt: number; value: VehicleIntelligenceBundle }>();

export const intelligenceService = {
  async analyzeVehicle(client: AppSupabaseClient, vehicle: MarketplaceItem): Promise<VehicleIntelligenceBundle> {
    const cached = bundleCache.get(vehicle.vehicleId);
    if (cached && cached.expiresAt > Date.now() && cached.value.price.currentBid === vehicle.currentBid && cached.value.activity.bidCount === vehicle.bidCount) return cached.value;
    const [extended, market] = await Promise.all([
      intelligenceRepository.getExtendedVehicleEvidence(client, vehicle),
      intelligenceRepository.getMarketSnapshot(client),
    ]);
    const evidence: VehicleIntelligenceEvidence = { vehicle, ...extended };
    const trust = calculateVehicleTrustScore(evidence);
    const value: VehicleIntelligenceBundle = {
      vehicleId: vehicle.vehicleId, generatedAt: new Date().toISOString(), trust,
      confidence: buildBuyerConfidencePanel(evidence, trust),
      summary: ruleBasedVehicleSummary.generate(evidence, trust),
      price: calculatePriceInsight(vehicle, market.items),
      seller: calculateSellerReputation(evidence.seller),
      activity: calculateAuctionActivity(evidence),
      reviewIndicators: calculateReviewIndicators(evidence),
      recommendations: calculateRecommendations(vehicle, market.items, market.sold),
      market: calculateMarketInsights(market.items),
    };
    bundleCache.set(vehicle.vehicleId, { expiresAt: Date.now() + 30_000, value });
    if (bundleCache.size > 250) { const oldest = bundleCache.keys().next().value; if (oldest) bundleCache.delete(oldest); }
    return value;
  },
};
