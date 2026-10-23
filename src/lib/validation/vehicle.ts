import { z } from "zod";
import {
  ACCIDENT_HISTORY_OPTIONS,
  BODY_TYPE_OPTIONS,
  COLOR_OPTIONS,
  COMPONENT_STATUS_OPTIONS,
  CONDITION_OPTIONS,
  DRIVE_OPTIONS,
  ENGINE_SIZE_UNIT_OPTIONS,
  FUEL_OPTIONS,
  IMPORT_STATUS_OPTIONS,
  MAX_VEHICLE_IMAGES,
  MIN_VEHICLE_IMAGES,
  ODOMETER_UNIT_OPTIONS,
  REGIONAL_SPECS_OPTIONS,
  REQUIRED_DOC_TYPES,
  SERVICE_HISTORY_OPTIONS,
  TRANSMISSION_OPTIONS,
} from "@/lib/vehicle-constants";
import type { DocType, VehicleCondition } from "@/types/database";

const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/i;

export function normalizeVin(vin: string) {
  return vin.trim().toUpperCase().replace(/\s+/g, "");
}

export function isValidVin(vin: string) {
  const v = normalizeVin(vin);
  if (!v) return false;
  return VIN_RE.test(v);
}

const yearMax = () => new Date().getFullYear() + 1;

export const vehicleFormSchema = z
  .object({
    make: z.string().trim().min(1, "الماركة مطلوبة"),
    model: z.string().trim().min(1, "الموديل مطلوب"),
    year: z.string().trim().min(1, "السنة مطلوبة"),
    trim: z.string().trim().min(1, "الفئة مطلوبة"),
    body_type: z.string().min(1, "نوع الهيكل مطلوب"),
    exterior_color: z.string().min(1, "اللون الخارجي مطلوب"),
    interior_color: z.string().min(1, "اللون الداخلي مطلوب"),
    vin: z.string().trim().min(1, "رقم الهيكل مطلوب"),
    plate_number: z.string().optional().default(""),
    city: z.string().trim().min(1, "المدينة مطلوبة"),
    odometer_value: z.string().trim().min(1, "قراءة العداد مطلوبة"),
    odometer_unit: z.enum(ODOMETER_UNIT_OPTIONS, {
      message: "وحدة العداد مطلوبة",
    }),
    import_status: z.string().optional().default(""),
    transmission: z.string().min(1, "ناقل الحركة مطلوب"),
    fuel_type: z.string().min(1, "نوع الوقود مطلوب"),
    drive_type: z.string().min(1, "نظام الدفع مطلوب"),
    engine_size: z.string().trim().min(1, "سعة المحرك مطلوبة"),
    engine_size_unit: z.enum(ENGINE_SIZE_UNIT_OPTIONS),
    engine_power_hp: z.string().trim().min(1, "قوة المحرك مطلوبة"),
    cylinders: z.string().trim().min(1, "عدد السلندرات مطلوب"),
    doors: z.string().trim().min(1, "عدد الأبواب مطلوب"),
    seats: z.string().trim().min(1, "عدد المقاعد مطلوب"),
    condition: z.string().min(1, "الحالة العامة مطلوبة"),
    regional_specs: z.string().min(1, "المواصفات الإقليمية مطلوبة"),
    keys_count: z.string().trim().min(1, "عدد المفاتيح مطلوب"),
    owners_count: z.string().trim().min(1, "عدد الملاك مطلوب"),
    service_history: z.string().min(1, "سجل الصيانة مطلوب"),
    accident_history: z.string().min(1, "سجل الحوادث مطلوب"),
    paint_status: z.string().min(1, "حالة الدهان مطلوبة"),
    chassis_status: z.string().min(1, "حالة الهيكل مطلوبة"),
    engine_status: z.string().min(1, "حالة المحرك مطلوبة"),
    gearbox_status: z.string().min(1, "حالة القير مطلوبة"),
    has_warranty: z.enum(["yes", "no"], {
      message: "حدد وجود الضمان",
    }),
    warranty_details: z.string().optional().default(""),
    registration_expiry: z.string().trim().min(1, "انتهاء الاستمارة مطلوب"),
    features: z.array(z.string()).default([]),
    description_ar: z
      .string()
      .trim()
      .min(20, "الوصف العربي مطلوب (20 حرفًا على الأقل)"),
    description_en: z.string().optional().default(""),
  })
  .superRefine((v, ctx) => {
    const year = Number(v.year);
    const yMax = yearMax();
    if (!Number.isInteger(year) || year < 1980 || year > yMax) {
      ctx.addIssue({
        code: "custom",
        path: ["year"],
        message: `السنة يجب أن تكون بين 1980 و ${yMax}`,
      });
    }
    if (!isValidVin(v.vin)) {
      ctx.addIssue({
        code: "custom",
        path: ["vin"],
        message: "رقم الهيكل (VIN) غير صالح — 17 حرفًا بدون I/O/Q",
      });
    }
    const odo = Number(v.odometer_value);
    if (!Number.isInteger(odo) || odo < 0 || odo > 10_000_000) {
      ctx.addIssue({
        code: "custom",
        path: ["odometer_value"],
        message: "قراءة العداد يجب أن تكون رقمًا صحيحًا بين 0 و10,000,000",
      });
    }
    const eng = Number(v.engine_size);
    const engineMax = v.engine_size_unit === "cc" ? 20_000 : 20;
    if (
      !Number.isFinite(eng) ||
      eng <= 0 ||
      eng > engineMax ||
      (v.engine_size_unit === "cc" && !Number.isInteger(eng))
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["engine_size"],
        message: `سعة المحرك يجب أن تكون أكبر من صفر وأقل من ${engineMax} ${v.engine_size_unit}`,
      });
    }
    const hp = Number(v.engine_power_hp);
    if (!Number.isInteger(hp) || hp < 0 || hp > 5_000) {
      ctx.addIssue({
        code: "custom",
        path: ["engine_power_hp"],
        message: "قوة المحرك يجب أن تكون رقمًا صحيحًا بين 0 و5,000 حصان",
      });
    }
    const countFields = [
      { key: "cylinders", label: "عدد السلندرات", max: 16 },
      { key: "doors", label: "عدد الأبواب", max: 5 },
      { key: "seats", label: "عدد المقاعد", max: 9 },
      { key: "keys_count", label: "عدد المفاتيح", max: 10 },
      { key: "owners_count", label: "عدد الملاك السابقين", max: 20 },
    ] as const;
    for (const { key, label, max } of countFields) {
      const n = Number(v[key]);
      if (!Number.isInteger(n) || n < 0 || n > max) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `${label} يجب أن يكون رقمًا صحيحًا بين 0 و${max}`,
        });
      }
    }
    if (v.has_warranty === "yes" && !v.warranty_details?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["warranty_details"],
        message: "تفاصيل الضمان مطلوبة عند وجود ضمان",
      });
    }
    if (v.registration_expiry) {
      const d = Date.parse(v.registration_expiry);
      if (Number.isNaN(d)) {
        ctx.addIssue({
          code: "custom",
          path: ["registration_expiry"],
          message: "تاريخ غير صالح",
        });
      }
    }
  });

export type VehicleFormValues = z.infer<typeof vehicleFormSchema>;

export type FieldErrors = Partial<
  Record<keyof VehicleFormValues | "images" | "documents" | "form", string>
>;

export function emptyVehicleForm(): VehicleFormValues {
  return {
    make: "",
    model: "",
    year: "",
    trim: "",
    body_type: "",
    exterior_color: "",
    interior_color: "",
    vin: "",
    plate_number: "",
    city: "",
    odometer_value: "",
    odometer_unit: "km",
    import_status: "",
    transmission: "",
    fuel_type: "",
    drive_type: "",
    engine_size: "",
    engine_size_unit: "L",
    engine_power_hp: "",
    cylinders: "",
    doors: "4",
    seats: "5",
    condition: "",
    regional_specs: "",
    keys_count: "2",
    owners_count: "1",
    service_history: "",
    accident_history: "",
    paint_status: "",
    chassis_status: "",
    engine_status: "",
    gearbox_status: "",
    has_warranty: "no",
    warranty_details: "",
    registration_expiry: "",
    features: [],
    description_ar: "",
    description_en: "",
  };
}

const BASIC_KEYS: (keyof VehicleFormValues)[] = [
  "make",
  "model",
  "year",
  "trim",
  "body_type",
  "exterior_color",
  "interior_color",
  "vin",
  "city",
  "odometer_value",
  "odometer_unit",
];

const TECH_KEYS: (keyof VehicleFormValues)[] = [
  "transmission",
  "fuel_type",
  "drive_type",
  "engine_size",
  "engine_size_unit",
  "engine_power_hp",
  "cylinders",
  "doors",
  "seats",
];

const CONDITION_KEYS: (keyof VehicleFormValues)[] = [
  "condition",
  "regional_specs",
  "keys_count",
  "owners_count",
  "service_history",
  "accident_history",
  "paint_status",
  "chassis_status",
  "engine_status",
  "gearbox_status",
  "has_warranty",
  "warranty_details",
  "registration_expiry",
];

const FEATURES_KEYS: (keyof VehicleFormValues)[] = [
  "features",
  "description_ar",
  "description_en",
];

function pickErrors(
  result: ReturnType<typeof vehicleFormSchema.safeParse>,
  keys: (keyof VehicleFormValues)[],
): FieldErrors {
  if (result.success) return {};
  const e: FieldErrors = {};
  const set = new Set(keys);
  for (const issue of result.error.issues) {
    const path = issue.path[0];
    if (typeof path === "string" && set.has(path as keyof VehicleFormValues)) {
      const k = path as keyof VehicleFormValues;
      if (!e[k]) e[k] = issue.message;
    }
  }
  return e;
}

export function validateStep1(values: VehicleFormValues): FieldErrors {
  return pickErrors(vehicleFormSchema.safeParse(values), BASIC_KEYS);
}

export function validateStep2(values: VehicleFormValues): FieldErrors {
  return pickErrors(vehicleFormSchema.safeParse(values), TECH_KEYS);
}

export function validateStep3(values: VehicleFormValues): FieldErrors {
  return pickErrors(vehicleFormSchema.safeParse(values), CONDITION_KEYS);
}

export function validateStep4(values: VehicleFormValues): FieldErrors {
  return pickErrors(vehicleFormSchema.safeParse(values), FEATURES_KEYS);
}

/** @deprecated use validateStep4 — kept for older imports */
export function validateStepDescription(values: VehicleFormValues): FieldErrors {
  return validateStep4(values);
}

export function validateImages(count: number, forSubmit: boolean): FieldErrors {
  const e: FieldErrors = {};
  if (count > MAX_VEHICLE_IMAGES) {
    e.images = `الحد الأقصى ${MAX_VEHICLE_IMAGES} صورة`;
  }
  if (forSubmit && count < MIN_VEHICLE_IMAGES) {
    e.images = `أضف ${MIN_VEHICLE_IMAGES} صور على الأقل`;
  }
  if (forSubmit && count === 0) {
    e.images = "الصور مطلوبة";
  }
  return e;
}

export function validateDocuments(
  types: DocType[],
  forSubmit: boolean,
): FieldErrors {
  const e: FieldErrors = {};
  if (!forSubmit) return e;
  for (const req of REQUIRED_DOC_TYPES) {
    if (!types.includes(req)) {
      e.documents = "المستندات المطلوبة: الاستمارة، الفحص، الملكية";
      break;
    }
  }
  return e;
}

export function validateForSubmit(
  values: VehicleFormValues,
  imageCount: number,
  docTypes: DocType[],
): FieldErrors {
  const full = vehicleFormSchema.safeParse(values);
  const fieldErrors: FieldErrors = {};
  if (!full.success) {
    for (const issue of full.error.issues) {
      const path = issue.path[0];
      if (typeof path === "string") {
        const k = path as keyof VehicleFormValues;
        if (!fieldErrors[k]) fieldErrors[k] = issue.message;
      }
    }
  }
  return {
    ...fieldErrors,
    ...validateImages(imageCount, true),
    ...validateDocuments(docTypes, true),
  };
}

export function validateDraftBasics(values: VehicleFormValues): FieldErrors {
  const e: FieldErrors = {};
  if (!values.make.trim() && !values.model.trim()) {
    e.form = "أدخل الماركة أو الموديل على الأقل لحفظ المسودة";
  }
  if (values.vin.trim() && !isValidVin(values.vin)) {
    e.vin = "رقم الهيكل (VIN) غير صالح";
  }
  return e;
}

export function buildTitle(values: VehicleFormValues) {
  const parts = [values.make, values.model, values.year, values.trim].filter(
    Boolean,
  );
  return parts.join(" ").trim() || "مسودة سيارة";
}

function buildEngineText(values: VehicleFormValues): string {
  const size = values.engine_size.trim();
  const unit = values.engine_size_unit || "L";
  const hp = values.engine_power_hp.trim();
  const cyl = values.cylinders.trim();
  const parts: string[] = [];
  if (size) parts.push(`${size}${unit}`);
  if (hp) parts.push(`${hp} HP`);
  if (cyl) parts.push(`${cyl} cyl`);
  return parts.join(" · ");
}

function odometerToKm(value: number, unit: string): number {
  if (unit === "miles") return Math.round(value * 1.60934);
  return Math.round(value);
}

export function formToPayload(values: VehicleFormValues) {
  const odo = Number(values.odometer_value) || 0;
  const unit = values.odometer_unit || "km";
  const mileageKm = odometerToKm(odo, unit);
  const exterior = values.exterior_color.trim();
  const engineText = buildEngineText(values);

  return {
    make: values.make.trim(),
    model: values.model.trim(),
    year: Number(values.year) || new Date().getFullYear(),
    trim: values.trim.trim(),
    color: exterior,
    exterior_color: exterior,
    interior_color: values.interior_color.trim(),
    body_type: values.body_type,
    vin: normalizeVin(values.vin),
    plate_number: values.plate_number?.trim() || null,
    mileage_km: mileageKm,
    odometer_value: Math.round(odo),
    odometer_unit: unit,
    city: values.city.trim(),
    transmission: values.transmission,
    fuel_type: values.fuel_type,
    engine: engineText,
    drive_type: values.drive_type,
    engine_size: values.engine_size ? Number(values.engine_size) : null,
    engine_size_unit: values.engine_size_unit || "L",
    engine_power_hp: values.engine_power_hp
      ? Number(values.engine_power_hp)
      : null,
    cylinders: values.cylinders ? Number(values.cylinders) : null,
    doors: values.doors ? Number(values.doors) : null,
    seats: values.seats ? Number(values.seats) : null,
    condition: (values.condition || "good") as VehicleCondition,
    regional_specs: values.regional_specs,
    keys_count: values.keys_count ? Number(values.keys_count) : null,
    owners_count: values.owners_count ? Number(values.owners_count) : null,
    service_history: values.service_history,
    accident_history: values.accident_history,
    paint_status: values.paint_status,
    chassis_status: values.chassis_status,
    engine_status: values.engine_status,
    gearbox_status: values.gearbox_status,
    has_warranty: values.has_warranty === "yes",
    warranty_details:
      values.has_warranty === "yes" ? values.warranty_details.trim() : "",
    registration_expiry: values.registration_expiry || null,
    features: values.features ?? [],
    import_status: values.import_status || "",
    description_ar: values.description_ar.trim(),
    description_en: values.description_en?.trim() || "",
    description: values.description_ar.trim(),
    title: buildTitle(values),
  };
}

export function vehicleRowToForm(v: {
  make?: string | null;
  model?: string | null;
  year?: number | null;
  trim?: string | null;
  color?: string | null;
  exterior_color?: string | null;
  interior_color?: string | null;
  body_type?: string | null;
  vin?: string | null;
  plate_number?: string | null;
  mileage_km?: number | null;
  odometer_value?: number | null;
  odometer_unit?: string | null;
  city?: string | null;
  transmission?: string | null;
  fuel_type?: string | null;
  drive_type?: string | null;
  engine_size?: number | null;
  engine_size_unit?: string | null;
  engine_power_hp?: number | null;
  cylinders?: number | null;
  doors?: number | null;
  seats?: number | null;
  condition?: string | null;
  regional_specs?: string | null;
  keys_count?: number | null;
  owners_count?: number | null;
  service_history?: string | null;
  accident_history?: string | null;
  paint_status?: string | null;
  chassis_status?: string | null;
  engine_status?: string | null;
  gearbox_status?: string | null;
  has_warranty?: boolean | null;
  warranty_details?: string | null;
  registration_expiry?: string | null;
  features?: string[] | null;
  import_status?: string | null;
  description_ar?: string | null;
  description?: string | null;
  description_en?: string | null;
}): VehicleFormValues {
  const base = emptyVehicleForm();
  const odoUnit =
    v.odometer_unit === "miles" || v.odometer_unit === "km"
      ? v.odometer_unit
      : "km";
  const odoVal =
    v.odometer_value != null && v.odometer_value > 0
      ? v.odometer_value
      : (v.mileage_km ?? 0);

  return {
    ...base,
    make: v.make ?? "",
    model: v.model ?? "",
    year: v.year != null ? String(v.year) : "",
    trim: v.trim ?? "",
    body_type: v.body_type ?? "",
    exterior_color: v.exterior_color || v.color || "",
    interior_color: v.interior_color ?? "",
    vin: v.vin ?? "",
    plate_number: v.plate_number ?? "",
    city: v.city ?? "",
    odometer_value: odoVal ? String(odoVal) : "",
    odometer_unit: odoUnit,
    import_status: v.import_status ?? "",
    transmission: v.transmission ?? "",
    fuel_type: v.fuel_type ?? "",
    drive_type: v.drive_type ?? "",
    engine_size: v.engine_size != null ? String(v.engine_size) : "",
    engine_size_unit:
      v.engine_size_unit === "cc" || v.engine_size_unit === "L"
        ? v.engine_size_unit
        : "L",
    engine_power_hp:
      v.engine_power_hp != null ? String(v.engine_power_hp) : "",
    cylinders: v.cylinders != null ? String(v.cylinders) : "",
    doors: v.doors != null ? String(v.doors) : base.doors,
    seats: v.seats != null ? String(v.seats) : base.seats,
    condition: (v.condition as VehicleFormValues["condition"]) || "",
    regional_specs: v.regional_specs ?? "",
    keys_count: v.keys_count != null ? String(v.keys_count) : base.keys_count,
    owners_count:
      v.owners_count != null ? String(v.owners_count) : base.owners_count,
    service_history: v.service_history ?? "",
    accident_history: v.accident_history ?? "",
    paint_status: v.paint_status ?? "",
    chassis_status: v.chassis_status ?? "",
    engine_status: v.engine_status ?? "",
    gearbox_status: v.gearbox_status ?? "",
    has_warranty: v.has_warranty ? "yes" : "no",
    warranty_details: v.warranty_details ?? "",
    registration_expiry: v.registration_expiry
      ? String(v.registration_expiry).slice(0, 10)
      : "",
    features: Array.isArray(v.features) ? [...v.features] : [],
    description_ar: v.description_ar || v.description || "",
    description_en: v.description_en ?? "",
  };
}

// re-export option const groups for schema docs / UI
export const OPTION_HINTS = {
  BODY_TYPE_OPTIONS,
  COLOR_OPTIONS,
  FUEL_OPTIONS,
  TRANSMISSION_OPTIONS,
  DRIVE_OPTIONS,
  CONDITION_OPTIONS,
  REGIONAL_SPECS_OPTIONS,
  SERVICE_HISTORY_OPTIONS,
  ACCIDENT_HISTORY_OPTIONS,
  COMPONENT_STATUS_OPTIONS,
  IMPORT_STATUS_OPTIONS,
};
