import type { SellerReputation, SellerReputationEvidence } from "@/intelligence/types";

function duration(hours?: number | null) {
  if (hours == null) return "غير متاح";
  if (hours <= 24) return "عادة خلال يوم";
  if (hours <= 72) return "عادة خلال 3 أيام";
  return `متوسط ${Math.round(hours / 24)} أيام`;
}

export function calculateSellerReputation(evidence?: SellerReputationEvidence): SellerReputation {
  const source = evidence ?? {};
  const acceptanceRate = source.decidedAuctions && source.acceptedAuctions != null ? Math.round((source.acceptedAuctions / source.decidedAuctions) * 100) : null;
  const known = [source.completedSales, source.averageTransferHours, acceptanceRate, source.averageResponseHours, source.buyerSatisfaction].filter((value) => value != null).length;
  const confidenceLevel = known >= 4 ? "high" : known >= 2 ? "medium" : "low";
  const level = (source.completedSales ?? 0) >= 10 && confidenceLevel !== "low" ? "established" : known >= 2 ? "developing" : "limited-data";
  return {
    level, confidenceLevel, completedSales: source.completedSales ?? null,
    transferSpeed: duration(source.averageTransferHours), acceptanceRate,
    buyerSatisfaction: source.buyerSatisfaction ?? null,
    responseTime: duration(source.averageResponseHours),
    verificationStatus: source.verificationStatus ?? "unknown",
    explanation: known ? `هذا السجل مبني على ${known} معلومات منشورة عن تعاملات البائع، ولا يتضمن بيانات شخصية.` : "لا توجد معاملات منشورة كافية لعرض سجل عن أداء البائع.",
  };
}
