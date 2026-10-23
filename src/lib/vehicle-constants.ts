export const MAX_VEHICLE_IMAGES = 12;
export const MIN_VEHICLE_IMAGES = 3;
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
export const MAX_VIDEO_SIZE_BYTES = 50 * 1024 * 1024; // 50MB
export const MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

export const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const ACCEPTED_VIDEO_TYPES = ["video/mp4", "video/webm"] as const;

export const VEHICLE_MEDIA_CATEGORIES = [
  "exterior",
  "interior",
  "engine",
  "other",
] as const;

export type VehicleMediaCategory =
  (typeof VEHICLE_MEDIA_CATEGORIES)[number];

export const ACCEPTED_DOC_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

export const TRANSMISSION_OPTIONS = [
  "automatic",
  "manual",
  "cvt",
] as const;

export const FUEL_OPTIONS = [
  "petrol",
  "diesel",
  "hybrid",
  "electric",
  "plugin_hybrid",
] as const;

export const DRIVE_OPTIONS = ["fwd", "rwd", "awd", "4wd"] as const;

export const CONDITION_OPTIONS = [
  "excellent",
  "good",
  "fair",
  "salvage",
] as const;

export const BODY_TYPE_OPTIONS = [
  "sedan",
  "suv",
  "crossover",
  "pickup",
  "coupe",
  "hatchback",
  "wagon",
  "van",
  "minivan",
  "convertible",
  "truck",
  "other",
] as const;

export const COLOR_OPTIONS = [
  "white",
  "black",
  "silver",
  "grey",
  "red",
  "blue",
  "green",
  "brown",
  "beige",
  "gold",
  "orange",
  "yellow",
  "purple",
  "maroon",
  "navy",
  "other",
] as const;

export const ODOMETER_UNIT_OPTIONS = ["km", "miles"] as const;

export const ENGINE_SIZE_UNIT_OPTIONS = ["L", "cc"] as const;

export const CYLINDER_OPTIONS = [0, 3, 4, 5, 6, 8, 10, 12, 16] as const;

export const DOOR_OPTIONS = [2, 3, 4, 5] as const;

export const SEAT_OPTIONS = [2, 4, 5, 6, 7, 8, 9] as const;

export const REGIONAL_SPECS_OPTIONS = [
  "gcc",
  "saudi",
  "american",
  "european",
  "japanese",
  "korean",
  "chinese",
  "canadian",
  "other",
] as const;

export const SERVICE_HISTORY_OPTIONS = [
  "full_agency",
  "full_private",
  "partial",
  "none",
  "unknown",
] as const;

export const ACCIDENT_HISTORY_OPTIONS = [
  "none",
  "minor",
  "major",
  "unknown",
] as const;

export const COMPONENT_STATUS_OPTIONS = [
  "original",
  "excellent",
  "good",
  "fair",
  "needs_work",
  "replaced",
  "unknown",
] as const;

export const IMPORT_STATUS_OPTIONS = [
  "local",
  "imported",
  "gcc_transfer",
  "other",
] as const;

export const MAKE_OPTIONS = [
  "Toyota",
  "Lexus",
  "Nissan",
  "Infiniti",
  "Hyundai",
  "Kia",
  "Genesis",
  "Honda",
  "Mazda",
  "Mitsubishi",
  "Suzuki",
  "Isuzu",
  "Ford",
  "Chevrolet",
  "GMC",
  "Cadillac",
  "Dodge",
  "Jeep",
  "Chrysler",
  "BMW",
  "Mercedes-Benz",
  "Audi",
  "Volkswagen",
  "Porsche",
  "Land Rover",
  "Range Rover",
  "Jaguar",
  "Mini",
  "Volvo",
  "Peugeot",
  "Renault",
  "Geely",
  "Changan",
  "MG",
  "Haval",
  "GAC",
  "BYD",
  "Tesla",
  "Lucid",
  "Other",
] as const;

export const SAUDI_CITIES = [
  "الرياض",
  "جدة",
  "مكة المكرمة",
  "المدينة المنورة",
  "الدمام",
  "الخبر",
  "الظهران",
  "الجبيل",
  "الأحساء",
  "الطائف",
  "تبوك",
  "أبها",
  "خميس مشيط",
  "حائل",
  "بريدة",
  "عنيزة",
  "القصيم",
  "جازان",
  "نجران",
  "ينبع",
  "الجوف",
  "سكاكا",
  "الباحة",
  "عرعر",
  "القريات",
  "رابغ",
  "أخرى",
] as const;

export const FEATURE_OPTIONS = [
  { value: "sunroof", label: "فتحة سقف" },
  { value: "panoramic_roof", label: "سقف بانوراما" },
  { value: "leather_seats", label: "مقاعد جلد" },
  { value: "heated_seats", label: "تدفئة مقاعد" },
  { value: "cooled_seats", label: "تبريد مقاعد" },
  { value: "electric_seats", label: "مقاعد كهربائية" },
  { value: "memory_seats", label: "ذاكرة مقاعد" },
  { value: "third_row", label: "صف ثالث" },
  { value: "navigation", label: "نظام ملاحة" },
  { value: "apple_carplay", label: "Apple CarPlay" },
  { value: "android_auto", label: "Android Auto" },
  { value: "bluetooth", label: "بلوتوث" },
  { value: "premium_audio", label: "صوتيات فاخرة" },
  { value: "camera_rear", label: "كاميرا خلفية" },
  { value: "camera_360", label: "كاميرا 360" },
  { value: "parking_sensors", label: "حساسات ركن" },
  { value: "blind_spot", label: "نقطة عمياء" },
  { value: "lane_keep", label: "مساعد المسار" },
  { value: "adaptive_cruise", label: "مثبت سرعة تكيفي" },
  { value: "cruise_control", label: "مثبت سرعة" },
  { value: "abs", label: "ABS" },
  { value: "esp", label: "ESP / ثبات إلكتروني" },
  { value: "airbags", label: "وسائد هوائية" },
  { value: "keyless", label: "دخول بدون مفتاح" },
  { value: "push_start", label: "تشغيل بصم / زر" },
  { value: "remote_start", label: "تشغيل عن بعد" },
  { value: "climate_control", label: "تحكم مناخي" },
  { value: "dual_zone_ac", label: "تكييف ثنائي المناطق" },
  { value: "rear_ac", label: "تكييف خلفي" },
  { value: "power_windows", label: "نوافذ كهربائية" },
  { value: "power_mirrors", label: "مرايا كهربائية" },
  { value: "alloy_wheels", label: "جنوط رياضية" },
  { value: "led_lights", label: "إضاءة LED" },
  { value: "fog_lights", label: "كشافات ضباب" },
  { value: "roof_rails", label: "حاملات سقف" },
  { value: "tow_hitch", label: "خطاف سحب" },
  { value: "spare_full", label: "إطار احتياطي كامل" },
  { value: "warranty_active", label: "ضمان ساري" },
  { value: "service_package", label: "باقة صيانة" },
] as const;

export const REQUIRED_DOC_TYPES = [
  "registration",
  "inspection",
  "ownership",
] as const;

export type RequiredDocType = (typeof REQUIRED_DOC_TYPES)[number];

export function yearOptions(from = 1980): number[] {
  const max = new Date().getFullYear() + 1;
  const years: number[] = [];
  for (let y = max; y >= from; y -= 1) years.push(y);
  return years;
}
