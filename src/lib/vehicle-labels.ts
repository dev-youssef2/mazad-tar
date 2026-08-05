/** Arabic display labels for vehicle field option values */

const LABELS: Record<string, string> = {
  // seller
  individual: "فرد",
  dealer: "معرض",
  company: "شركة",
  // transmission
  automatic: "أوتوماتيك",
  manual: "عادي",
  cvt: "CVT",
  // fuel
  petrol: "بنزين",
  diesel: "ديزل",
  hybrid: "هجين",
  electric: "كهرباء",
  plugin_hybrid: "هجين قابل للشحن",
  // drive
  fwd: "دفع أمامي (FWD)",
  rwd: "دفع خلفي (RWD)",
  awd: "دفع كلي (AWD)",
  "4wd": "رباعي (4WD)",
  // condition
  excellent: "ممتازة",
  good: "جيدة",
  fair: "مقبولة",
  salvage: "تشليح",
  // body
  sedan: "سيدان",
  suv: "دفع رباعي",
  crossover: "كروس أوفر",
  pickup: "بيك أب",
  coupe: "كوبيه",
  hatchback: "هاتشباك",
  wagon: "ستيشن",
  van: "فان",
  minivan: "ميني فان",
  convertible: "مكشوفة",
  truck: "شاحنة",
  other: "أخرى",
  // colors
  white: "أبيض",
  black: "أسود",
  silver: "فضي",
  grey: "رمادي",
  red: "أحمر",
  blue: "أزرق",
  green: "أخضر",
  brown: "بني",
  beige: "بيج",
  gold: "ذهبي",
  orange: "برتقالي",
  yellow: "أصفر",
  purple: "بنفسجي",
  maroon: "عنابي",
  navy: "كحلي",
  // odometer
  km: "كم",
  miles: "ميل",
  // regional
  gcc: "خليجي (GCC)",
  saudi: "سعودي",
  american: "أمريكي",
  european: "أوروبي",
  japanese: "ياباني",
  korean: "كوري",
  chinese: "صيني",
  canadian: "كندي",
  // service
  full_agency: "وكالة كاملة",
  full_private: "سجل صيانة كامل",
  partial: "جزئي",
  none: "لا يوجد",
  unknown: "غير معروف",
  // accident
  minor: "بسيط",
  major: "جسيم",
  // component
  original: "أصلية",
  needs_work: "تحتاج عمل",
  replaced: "مستبدلة",
  // import
  local: "محلي",
  imported: "مستورد",
  gcc_transfer: "نقل خليجي",
  // features
  sunroof: "فتحة سقف",
  panoramic_roof: "سقف بانوراما",
  leather_seats: "مقاعد جلد",
  heated_seats: "تدفئة مقاعد",
  cooled_seats: "تبريد مقاعد",
  electric_seats: "مقاعد كهربائية",
  memory_seats: "ذاكرة مقاعد",
  third_row: "صف ثالث",
  navigation: "نظام ملاحة",
  apple_carplay: "Apple CarPlay",
  android_auto: "Android Auto",
  bluetooth: "بلوتوث",
  premium_audio: "صوتيات فاخرة",
  camera_rear: "كاميرا خلفية",
  camera_360: "كاميرا 360",
  parking_sensors: "حساسات ركن",
  blind_spot: "نقطة عمياء",
  lane_keep: "مساعد المسار",
  adaptive_cruise: "مثبت سرعة تكيفي",
  cruise_control: "مثبت سرعة",
  abs: "ABS",
  esp: "ESP / ثبات إلكتروني",
  airbags: "وسائد هوائية",
  keyless: "دخول بدون مفتاح",
  push_start: "تشغيل بصم / زر",
  remote_start: "تشغيل عن بعد",
  climate_control: "تحكم مناخي",
  dual_zone_ac: "تكييف ثنائي المناطق",
  rear_ac: "تكييف خلفي",
  power_windows: "نوافذ كهربائية",
  power_mirrors: "مرايا كهربائية",
  alloy_wheels: "جنوط رياضية",
  led_lights: "إضاءة LED",
  fog_lights: "كشافات ضباب",
  roof_rails: "حاملات سقف",
  tow_hitch: "خطاف سحب",
  spare_full: "إطار احتياطي كامل",
  warranty_active: "ضمان ساري",
  service_package: "باقة صيانة",
};

export function vehicleLabel(value?: string | number | boolean | null): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "نعم" : "لا";
  if (typeof value === "number") return String(value);
  return LABELS[value] ?? value;
}

export function featureLabels(features?: string[] | null): string[] {
  if (!features?.length) return [];
  return features.map((f) => vehicleLabel(f));
}

const VEHICLE_NAME_LABELS: Array<[string, string]> = [
  ["Mercedes-Benz", "مرسيدس"],
  ["Land Cruiser", "لاندكروزر"],
  ["Chevrolet", "شيفروليه"],
  ["Lamborghini", "لامبورغيني"],
  ["Hyundai", "هيونداي"],
  ["Porsche", "بورشه"],
  ["Toyota", "تويوتا"],
  ["Nissan", "نيسان"],
  ["Mercedes", "مرسيدس"],
  ["Lexus", "لكزس"],
  ["Honda", "هوندا"],
  ["Camry", "كامري"],
  ["Corolla", "كورولا"],
  ["Ford", "فورد"],
  ["GMC", "جي إم سي"],
  ["BMW", "بي إم دبليو"],
  ["Audi", "أودي"],
  ["Kia", "كيا"],
  ["Mazda", "مازدا"],
  ["Isuzu", "إيسوزو"],
  ["Tesla", "تسلا"],
  ["Fiat", "فيات"],
];

/** Localizes vehicle titles for Arabic storefront surfaces without changing stored/filter values. */
export function localizeVehicleName(value: string): string {
  return VEHICLE_NAME_LABELS.reduce(
    (localized, [source, label]) => localized.replaceAll(source, label),
    value,
  );
}
