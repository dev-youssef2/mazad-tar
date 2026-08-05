import type { MarketplaceItem } from "@/domain/marketplace";

export type SignalState = "positive" | "neutral" | "warning" | "unknown";
export type RiskLevel = "low" | "moderate" | "elevated";
export type ConfidenceLevel = "high" | "medium" | "low";

export type TrustFactor = {
  key: string;
  label: string;
  score: number | null;
  weight: number;
  state: SignalState;
  evidence: string;
  explanation: string;
};

export type VehicleTrustScore = {
  overallScore: number;
  riskLevel: RiskLevel;
  confidenceLevel: ConfidenceLevel;
  evidenceCoverage: number;
  factors: TrustFactor[];
  methodologyVersion: string;
};

export type VerificationEvidence = {
  inspectionVerified?: boolean;
  ownershipDocumentsVerified?: boolean;
  vinVerified?: boolean;
  readyForTransfer?: boolean;
};

export type VehicleIntelligenceEvidence = {
  vehicle: MarketplaceItem;
  ownersCount?: number | null;
  registrationExpiry?: string | null;
  hasWarranty?: boolean | null;
  warrantyDetails?: string | null;
  auctionCount?: number | null;
  failedTransferCount?: number | null;
  verification?: VerificationEvidence;
  bidTimestamps?: string[];
  viewCount?: number | null;
  watchlistCount?: number | null;
  seller?: SellerReputationEvidence;
};

export type ConfidenceItem = {
  key: string;
  label: string;
  state: "verified" | "pending" | "attention";
  explanation: string;
};

export type BuyerConfidencePanel = {
  verified: ConfidenceItem[];
  pending: ConfidenceItem[];
  warnings: ConfidenceItem[];
};

export type RuleBasedVehicleSummary = {
  overallCondition: "excellent" | "good" | "mixed" | "needs-review";
  headline: string;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  generator: "rules-v1";
};

export type PriceInsight = {
  currentBid: number;
  estimatedLow: number | null;
  estimatedHigh: number | null;
  marketMedian: number | null;
  position: "below-market" | "fair" | "above-market" | "insufficient-data";
  confidenceLevel: ConfidenceLevel;
  comparableCount: number;
  explanation: string;
};

export type SellerReputationEvidence = {
  completedSales?: number | null;
  averageTransferHours?: number | null;
  acceptedAuctions?: number | null;
  decidedAuctions?: number | null;
  averageResponseHours?: number | null;
  buyerSatisfaction?: number | null;
  verificationStatus?: "verified" | "partial" | "unknown";
};

export type SellerReputation = {
  level: "established" | "developing" | "limited-data";
  confidenceLevel: ConfidenceLevel;
  completedSales: number | null;
  transferSpeed: string;
  acceptanceRate: number | null;
  buyerSatisfaction: number | null;
  responseTime: string;
  verificationStatus: "verified" | "partial" | "unknown";
  explanation: string;
};

export type AuctionActivityIntelligence = {
  level: "high" | "medium" | "low";
  score: number;
  viewCount: number | null;
  watchlistCount: number | null;
  bidCount: number;
  participantCount: number;
  bidsPerHour: number;
  timeSinceLastBidMinutes: number | null;
  trend: "accelerating" | "steady" | "cooling" | "insufficient-data";
  explanation: string;
};

export type ReviewIndicator = {
  key: string;
  label: string;
  state: "clear" | "needs-review" | "unavailable";
  explanation: string;
};

export type FraudIndicatorResult = {
  reviewLevel: "standard" | "additional-review";
  indicators: ReviewIndicator[];
  disclaimer: string;
};

export type RecommendationGroup = {
  similarVehicles: MarketplaceItem[];
  betterValue: MarketplaceItem[];
  recentlySoldSimilar: Array<{ id: string; title: string; make: string; model: string; year: number; city: string }>;
};

export type ModelMarketInsight = {
  make: string;
  model: string;
  averagePrice: number;
  medianPrice: number;
  averageAuctionHours: number;
  demandLevel: "high" | "medium" | "low";
  sampleSize: number;
};

export type MarketInsights = {
  generatedAt: string;
  popularMakes: Array<{ make: string; listings: number; activity: number }>;
  models: ModelMarketInsight[];
};

export type VehicleIntelligenceBundle = {
  vehicleId: string;
  generatedAt: string;
  trust: VehicleTrustScore;
  confidence: BuyerConfidencePanel;
  summary: RuleBasedVehicleSummary;
  price: PriceInsight;
  seller: SellerReputation;
  activity: AuctionActivityIntelligence;
  reviewIndicators: FraudIndicatorResult;
  recommendations: RecommendationGroup;
  market: MarketInsights;
};
