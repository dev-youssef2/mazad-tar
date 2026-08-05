import type { BuyerConfidencePanel, ConfidenceItem, VehicleIntelligenceEvidence, VehicleTrustScore } from "@/intelligence/types";

function item(key: string, label: string, verified: boolean | undefined, yes: string, pending: string): ConfidenceItem {
  return { key, label, state: verified ? "verified" : "pending", explanation: verified ? yes : pending };
}

export function buildBuyerConfidencePanel(evidence: VehicleIntelligenceEvidence, trust: VehicleTrustScore): BuyerConfidencePanel {
  const inspectionComplete = trust.factors.find((factor) => factor.key === "inspection")?.score === 100;
  const hasServiceHistory = !["", "none", "unknown"].includes(evidence.vehicle.serviceHistory);
  const items = [
    item("inspection", "الفحص الأساسي", evidence.verification?.inspectionVerified, "تم التحقق من بيانات الفحص المنشورة.", inspectionComplete ? "تفاصيل الفحص منشورة، لكن حالة التحقق منها غير منشورة." : "بعض تفاصيل الفحص لم تُنشر، وحالة التحقق غير متاحة."),
    item("ownership", "مستندات الملكية", evidence.verification?.ownershipDocumentsVerified, "تم التحقق من مستندات الملكية.", "حالة التحقق غير معروضة للمشتري حتى الآن."),
    item("vin", "رقم الهيكل", evidence.verification?.vinVerified, "تمت مطابقة رقم الهيكل دون عرض الرقم نفسه.", "لم تُنشر حالة مطابقة رقم الهيكل."),
    item("service", "سجل الصيانة", undefined, "", hasServiceHistory ? "يوجد سجل صيانة معلن، لكن لم تُنشر حالة التحقق منه." : "لم يتم توفير سجل الصيانة."),
    item("transfer", "الجاهزية لنقل الملكية", evidence.verification?.readyForTransfer, "المركبة جاهزة لإجراءات النقل.", "الجاهزية للنقل تحتاج تأكيدًا قبل إتمام الصفقة."),
  ];
  const warnings = trust.factors.filter((factor) => factor.state === "warning").map((factor) => ({ key: factor.key, label: factor.label, state: "attention" as const, explanation: `${factor.explanation} ننصحك بمراجعة التفاصيل قبل المزايدة.` }));
  return { verified: items.filter((entry) => entry.state === "verified"), pending: items.filter((entry) => entry.state === "pending"), warnings };
}
