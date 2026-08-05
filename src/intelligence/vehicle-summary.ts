import type { RuleBasedVehicleSummary, VehicleIntelligenceEvidence, VehicleTrustScore } from "@/intelligence/types";

export interface VehicleSummaryGenerator {
  generate(evidence: VehicleIntelligenceEvidence, trust: VehicleTrustScore): RuleBasedVehicleSummary;
}

export const ruleBasedVehicleSummary: VehicleSummaryGenerator = {
  generate(evidence, trust) {
    const positive = trust.factors.filter((factor) => factor.state === "positive");
    const attention = trust.factors.filter((factor) => factor.state === "warning");
    const strengths = positive.slice(0, 4).map((factor) => factor.label);
    const weaknesses = attention.slice(0, 4).map((factor) => factor.label);
    const recommendations = [
      ...attention.slice(0, 2).map((factor) => `راجع ${factor.label} وتفاصيل الفحص المرتبطة به.`),
      ...(trust.confidenceLevel === "low" ? ["اطلب استكمال البيانات غير المتاحة قبل رفع مزايدتك."] : []),
      ...(evidence.vehicle.status === "live" ? ["حدد حدك الأعلى مسبقًا ولا تعتمد على نشاط المزاد وحده."] : ["احفظ المركبة وراجع البيانات مرة أخرى قبل بدء المزاد."]),
    ];
    const overallCondition = trust.overallScore >= 85 ? "excellent" : trust.overallScore >= 72 ? "good" : trust.overallScore >= 55 ? "mixed" : "needs-review";
    const conditionLabel = trust.confidenceLevel === "low" ? "المعلومات المنشورة لا تكفي للحكم على حالتها" : overallCondition === "excellent" ? "المعلومات المنشورة عن حالتها مطمئنة" : overallCondition === "good" ? "المعلومات المنشورة عن حالتها جيدة" : overallCondition === "mixed" ? "فيها نقاط جيدة وأخرى تحتاج مراجعة" : "تحتاج مراجعة إضافية قبل المزايدة";
    return {
      overallCondition,
      headline: `${evidence.vehicle.title}: ${conditionLabel}`,
      summary: `اعتمد هذا الملخص على ${trust.factors.filter((factor) => factor.score != null).length} معلومة منشورة عن السيارة والفحص. ${strengths.length ? `أبرز النقاط الجيدة: ${strengths.slice(0, 2).join("، ")}.` : "لا توجد معلومات كافية لإبراز ميزة مؤكدة."} ${weaknesses.length ? `راجع بشكل خاص: ${weaknesses.slice(0, 2).join("، ")}.` : "لم تظهر ملاحظات واضحة في المعلومات المنشورة، لكن قد تبقى معلومات غير متاحة."}`,
      strengths,
      weaknesses,
      recommendations: [...new Set(recommendations)], generator: "rules-v1",
    };
  },
};
