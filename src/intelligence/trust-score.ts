import type { TrustFactor, VehicleIntelligenceEvidence, VehicleTrustScore } from "@/intelligence/types";

const METHODOLOGY_VERSION = "trust-score-v1.0";
const EXPECTED_ANNUAL_KM = 20_000;

const QUALITY: Record<string, number> = {
  excellent: 1, original: 1, full_agency: 1, saudi: 1, gcc: 1,
  good: 0.85, full_private: 0.9,
  partial: 0.62, fair: 0.55, minor: 0.65, local: 0.9,
  replaced: 0.42, needs_work: 0.25, major: 0.18,
};

function known(value?: string | null) { return Boolean(value && value !== "unknown" && value !== "other"); }
function factor(key: string, label: string, weight: number, value: string | undefined | null, explanation: string, scale?: Record<string, number>): TrustFactor {
  if (!known(value)) return { key, label, score: null, weight, state: "unknown", evidence: "غير متاح", explanation: `لم تُنشر معلومات عن ${label}.` };
  const normalized = scale?.[value!] ?? QUALITY[value!] ?? 0.65;
  return { key, label, score: Math.round(normalized * 100), weight, state: normalized >= 0.8 ? "positive" : normalized >= 0.5 ? "neutral" : "warning", evidence: value!, explanation };
}

function mileageFactor(evidence: VehicleIntelligenceEvidence): TrustFactor {
  const age = Math.max(1, new Date().getFullYear() - evidence.vehicle.year + 1);
  const expected = age * EXPECTED_ANNUAL_KM;
  const ratio = evidence.vehicle.mileageKm / expected;
  const score = ratio <= 0.8 ? 100 : ratio <= 1.2 ? 85 : ratio <= 1.6 ? 60 : 30;
  return { key: "mileage", label: "الممشى مقابل العمر", score, weight: 8, state: score >= 80 ? "positive" : score >= 55 ? "neutral" : "warning", evidence: `${evidence.vehicle.mileageKm.toLocaleString("ar-SA")} كم خلال ${age} سنة`, explanation: `تمت مقارنة الممشى بمرجع استخدام سنوي قدره ${EXPECTED_ANNUAL_KM.toLocaleString("ar-SA")} كم.` };
}

function ageFactor(evidence: VehicleIntelligenceEvidence): TrustFactor {
  const age = Math.max(0, new Date().getFullYear() - evidence.vehicle.year);
  const score = age <= 3 ? 100 : age <= 7 ? 82 : age <= 12 ? 62 : 45;
  return { key: "age", label: "عمر المركبة", score, weight: 4, state: score >= 80 ? "positive" : "neutral", evidence: `${age} سنة`, explanation: "عمر السيارة جزء صغير من الحساب، ونتائج الفحص أهم منه." };
}

function optionalBooleanFactor(key: string, label: string, weight: number, value: boolean | undefined | null, positive: string, negative: string): TrustFactor {
  if (value == null) return { key, label, score: null, weight, state: "unknown", evidence: "غير متاح", explanation: `لم يتم تأكيد ${label}.` };
  return { key, label, score: value ? 100 : 55, weight, state: value ? "positive" : "neutral", evidence: value ? positive : negative, explanation: value ? positive : negative };
}

export function calculateVehicleTrustScore(evidence: VehicleIntelligenceEvidence): VehicleTrustScore {
  const vehicle = evidence.vehicle;
  const inspectionValues = [vehicle.chassisStatus, vehicle.engineStatus, vehicle.gearboxStatus, vehicle.paintStatus];
  const inspectionKnown = inspectionValues.filter(known).length;
  const inspectionScore = Math.round((inspectionKnown / inspectionValues.length) * 100);
  const factors: TrustFactor[] = [
    { key: "inspection", label: "اكتمال بيانات الفحص", score: inspectionScore, weight: 12, state: inspectionScore === 100 ? "positive" : inspectionScore >= 50 ? "neutral" : "warning", evidence: `${inspectionKnown}/${inspectionValues.length} نتائج منشورة`, explanation: "يوضح مقدار ما نُشر من نتائج الفحص الأساسية، ولا يعني أن السيارة اجتازت التحقق." },
    factor("chassis", "حالة الشاصي", 14, vehicle.chassisStatus, "حالة الشاصي مأخوذة من بيانات الفحص المنشورة."),
    factor("engine", "حالة المحرك", 13, vehicle.engineStatus, "حالة المحرك مأخوذة من بيانات الفحص المنشورة."),
    factor("transmission", "حالة ناقل الحركة", 11, vehicle.gearboxStatus, "حالة ناقل الحركة مأخوذة من بيانات الفحص المنشورة."),
    factor("paint", "حالة الطلاء", 7, vehicle.paintStatus, "حالة الطلاء تساعدك على فهم تاريخ السيارة وقيمتها، لكنها لا تحكم على المحرك."),
    factor("service", "سجل الصيانة", 9, vehicle.serviceHistory, "سجل الصيانة المنتظم يساعد على فهم طريقة العناية بالسيارة.", { full_agency: 1, full_private: 0.9, partial: 0.62, none: 0.25 }),
    factor("accidents", "سجل الحوادث", 10, vehicle.accidentHistory, "تاريخ الحوادث عامل مراجعة، ويظل الفحص الفني هو المرجع الأساسي.", { none: 1, minor: 0.65, major: 0.18 }),
    mileageFactor(evidence), ageFactor(evidence),
    factor("regional", "المواصفات", 4, vehicle.regionalSpecs, "المواصفات السعودية أو الخليجية أنسب عادةً للاستخدام المحلي."),
    optionalBooleanFactor("warranty", "الضمان", 3, evidence.hasWarranty, "يوجد ضمان معلن", "لا يوجد ضمان معلن"),
  ];
  if (evidence.ownersCount != null) {
    const score = evidence.ownersCount <= 1 ? 100 : evidence.ownersCount === 2 ? 85 : evidence.ownersCount === 3 ? 65 : 42;
    factors.push({ key: "owners", label: "عدد الملاك", score, weight: 3, state: score >= 80 ? "positive" : score >= 60 ? "neutral" : "warning", evidence: `${evidence.ownersCount} مالك`, explanation: "يُستخدم عدد الملاك كإشارة منخفضة الوزن ولا يثبت جودة الاستخدام السابق." });
  } else factors.push({ key: "owners", label: "عدد الملاك", score: null, weight: 3, state: "unknown", evidence: "غير متاح", explanation: "عدد الملاك غير متاح في العرض العام." });
  if (evidence.registrationExpiry) {
    const valid = Date.parse(evidence.registrationExpiry) > Date.now();
    factors.push({ key: "registration", label: "صلاحية الاستمارة", score: valid ? 100 : 25, weight: 2, state: valid ? "positive" : "warning", evidence: valid ? "سارية" : "منتهية", explanation: valid ? "تاريخ الاستمارة المنشور ما زال ساريًا." : "تاريخ الاستمارة المنشور منتهٍ." });
  } else factors.push({ key: "registration", label: "صلاحية الاستمارة", score: null, weight: 2, state: "unknown", evidence: "غير متاح", explanation: "تاريخ الصلاحية غير معروض للمشتري." });

  const available = factors.filter((item) => item.score != null);
  const availableWeight = available.reduce((sum, item) => sum + item.weight, 0);
  const totalWeight = factors.reduce((sum, item) => sum + item.weight, 0);
  const overallScore = availableWeight ? Math.round(available.reduce((sum, item) => sum + item.score! * item.weight, 0) / availableWeight) : 0;
  const evidenceCoverage = Math.round((availableWeight / totalWeight) * 100);
  return {
    overallScore,
    riskLevel: overallScore >= 80 ? "low" : overallScore >= 60 ? "moderate" : "elevated",
    confidenceLevel: evidenceCoverage >= 82 ? "high" : evidenceCoverage >= 58 ? "medium" : "low",
    evidenceCoverage, factors, methodologyVersion: METHODOLOGY_VERSION,
  };
}
