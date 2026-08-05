import type { FraudIndicatorResult, ReviewIndicator, VehicleIntelligenceEvidence } from "@/intelligence/types";

export function calculateReviewIndicators(evidence: VehicleIntelligenceEvidence): FraudIndicatorResult {
  const vehicle = evidence.vehicle; const age = Math.max(1, new Date().getFullYear() - vehicle.year + 1); const annual = vehicle.mileageKm / age;
  const indicators: ReviewIndicator[] = [
    { key: "mileage", label: "اتساق الممشى مع العمر", state: annual > 45_000 || annual < 1_000 ? "needs-review" : "clear", explanation: annual > 45_000 || annual < 1_000 ? "المعدل السنوي خارج النطاق المعتاد؛ ننصح بمطابقة سجل الصيانة والفحص." : "الممشى متسق بصورة عامة مع عمر المركبة." },
    { key: "transfers", label: "سجل إتمام نقل الملكية", state: evidence.failedTransferCount == null ? "unavailable" : evidence.failedTransferCount >= 2 ? "needs-review" : "clear", explanation: evidence.failedTransferCount == null ? "لا تتوفر بيانات كافية عن عمليات النقل السابقة." : evidence.failedTransferCount >= 2 ? "توجد محاولات نقل سابقة لم تكتمل؛ يحتاج السبب إلى مراجعة." : "لا تظهر حالات متكررة لعدم اكتمال النقل." },
    { key: "relisting", label: "تكرار إعادة العرض", state: evidence.auctionCount == null ? "unavailable" : evidence.auctionCount >= 3 ? "needs-review" : "clear", explanation: evidence.auctionCount == null ? "عدد مرات العرض السابقة غير متاح." : evidence.auctionCount >= 3 ? "عُرضت المركبة عدة مرات؛ ننصح بمراجعة أسباب عدم إتمام البيع." : "لا يظهر تكرار مرتفع في إعادة العرض." },
    { key: "documents", label: "حالة مستندات الملكية", state: evidence.verification?.ownershipDocumentsVerified ? "clear" : evidence.verification?.ownershipDocumentsVerified === false ? "needs-review" : "unavailable", explanation: evidence.verification?.ownershipDocumentsVerified ? "تم نشر تأكيد مستندات الملكية." : evidence.verification?.ownershipDocumentsVerified === false ? "تحتاج مستندات الملكية إلى مراجعة قبل الإتمام." : "لم تُنشر حالة التحقق من مستندات الملكية." },
    { key: "bidding", label: "نمط نشاط المزايدات", state: vehicle.participantCount <= 1 && vehicle.bidCount >= 12 ? "needs-review" : "clear", explanation: vehicle.participantCount <= 1 && vehicle.bidCount >= 12 ? "عدد المزايدات مرتفع مقارنة بعدد المشاركين؛ راجع سجل النشاط وحدك الأعلى قبل القرار." : "لا تظهر إشارة غير معتادة من الأعداد الإجمالية المتاحة." },
  ];
  return { reviewLevel: indicators.some((item) => item.state === "needs-review") ? "additional-review" : "standard", indicators, disclaimer: "هذه مؤشرات مساعدة وليست اتهامًا أو حكمًا نهائيًا. راجع المستندات والفحص قبل المزايدة." };
}
