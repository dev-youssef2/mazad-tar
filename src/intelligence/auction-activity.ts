import type { AuctionActivityIntelligence, VehicleIntelligenceEvidence } from "@/intelligence/types";

export function calculateAuctionActivity(evidence: VehicleIntelligenceEvidence): AuctionActivityIntelligence {
  const vehicle = evidence.vehicle; const now = Date.now(); const start = Date.parse(vehicle.startsAt);
  const elapsedHours = Math.max(1 / 60, (now - start) / 3_600_000);
  const bidsPerHour = Math.round((vehicle.bidCount / elapsedHours) * 10) / 10;
  const timestamps = (evidence.bidTimestamps ?? []).map(Date.parse).filter(Number.isFinite).sort((a, b) => a - b);
  const last = timestamps.at(-1); const timeSinceLastBidMinutes = last ? Math.max(0, Math.round((now - last) / 60_000)) : null;
  let trend: AuctionActivityIntelligence["trend"] = "insufficient-data";
  if (timestamps.length >= 4) { const midpoint = start + (now - start) / 2; const early = timestamps.filter((time) => time < midpoint).length; const recent = timestamps.length - early; trend = recent > early * 1.35 ? "accelerating" : early > recent * 1.35 ? "cooling" : "steady"; }
  const observed = Math.min(45, vehicle.bidCount * 3) + Math.min(35, vehicle.participantCount * 7) + Math.min(20, bidsPerHour * 4);
  const score = Math.round(observed); const level = score >= 70 ? "high" : score >= 35 ? "medium" : "low";
  return { level, score, viewCount: evidence.viewCount ?? null, watchlistCount: evidence.watchlistCount ?? null, bidCount: vehicle.bidCount, participantCount: vehicle.participantCount, bidsPerHour, timeSinceLastBidMinutes, trend, explanation: `يعتمد مستوى النشاط على عدد المزايدات والمشاركين وسرعة المزايدة. ${evidence.viewCount == null || evidence.watchlistCount == null ? "المشاهدات والمتابعة غير متاحة حاليًا، لذلك لم نستخدمها." : "أعداد المشاهدات والمتابعة متاحة في هذا العرض."}` };
}
