import {
  MAX_VEHICLE_IMAGES,
  MIN_VEHICLE_IMAGES,
  REQUIRED_DOC_TYPES,
} from "@/lib/vehicle-constants";
import type { DocType, VehicleCondition } from "@/types/database";

export type VehicleFormValues = {
  make: string;
  model: string;
  year: string;
  trim: string;
  color: string;
  vin: string;
  plate_number: string;
  mileage_km: string;
  city: string;
  transmission: string;
  fuel_type: string;
  engine: string;
  drive_type: string;
  condition: VehicleCondition | "";
  description_ar: string;
  description_en: string;
};

export type FieldErrors = Partial<Record<keyof VehicleFormValues | "images" | "documents" | "form", string>>;

const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/i;

export function normalizeVin(vin: string) {
  return vin.trim().toUpperCase().replace(/\s+/g, "");
}

export function isValidVin(vin: string) {
  const v = normalizeVin(vin);
  if (!v) return false;
  return VIN_RE.test(v);
}

export function emptyVehicleForm(): VehicleFormValues {
  return {
    make: "",
    model: "",
    year: "",
    trim: "",
    color: "",
    vin: "",
    plate_number: "",
    mileage_km: "",
    city: "",
    transmission: "",
    fuel_type: "",
    engine: "",
    drive_type: "",
    condition: "",
    description_ar: "",
    description_en: "",
  };
}

export function validateStep1(values: VehicleFormValues): FieldErrors {
  const e: FieldErrors = {};
  if (!values.make.trim()) e.make = "الماركة مطلوبة";
  if (!values.model.trim()) e.model = "الموديل مطلوب";
  const year = Number(values.year);
  const yMax = new Date().getFullYear() + 1;
  if (!values.year || Number.isNaN(year) || year < 1980 || year > yMax) {
    e.year = `السنة يجب أن تكون بين 1980 و ${yMax}`;
  }
  if (!values.trim.trim()) e.trim = "الفئة مطلوبة";
  if (!values.color.trim()) e.color = "اللون مطلوب";
  if (!isValidVin(values.vin)) {
    e.vin = "رقم الهيكل (VIN) غير صالح — 17 حرفًا بدون I/O/Q";
  }
  const mileage = Number(values.mileage_km);
  if (values.mileage_km === "" || Number.isNaN(mileage) || mileage < 0) {
    e.mileage_km = "الممشى مطلوب ويجب أن يكون رقمًا صحيحًا";
  }
  if (!values.city.trim()) e.city = "المدينة مطلوبة";
  return e;
}

export function validateStep2(values: VehicleFormValues): FieldErrors {
  const e: FieldErrors = {};
  if (!values.transmission) e.transmission = "ناقل الحركة مطلوب";
  if (!values.fuel_type) e.fuel_type = "نوع الوقود مطلوب";
  if (!values.engine.trim()) e.engine = "المحرك مطلوب";
  if (!values.drive_type) e.drive_type = "نظام الدفع مطلوب";
  if (!values.condition) e.condition = "الحالة مطلوبة";
  return e;
}

export function validateStep3(values: VehicleFormValues): FieldErrors {
  const e: FieldErrors = {};
  if (!values.description_ar.trim() || values.description_ar.trim().length < 20) {
    e.description_ar = "الوصف العربي مطلوب (20 حرفًا على الأقل)";
  }
  return e;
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
  return {
    ...validateStep1(values),
    ...validateStep2(values),
    ...validateStep3(values),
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

export function formToPayload(values: VehicleFormValues) {
  return {
    make: values.make.trim(),
    model: values.model.trim(),
    year: Number(values.year) || new Date().getFullYear(),
    trim: values.trim.trim(),
    color: values.color.trim(),
    vin: normalizeVin(values.vin),
    plate_number: values.plate_number.trim() || null,
    mileage_km: Number(values.mileage_km) || 0,
    city: values.city.trim(),
    transmission: values.transmission,
    fuel_type: values.fuel_type,
    engine: values.engine.trim(),
    drive_type: values.drive_type,
    condition: (values.condition || "good") as VehicleCondition,
    description_ar: values.description_ar.trim(),
    description_en: values.description_en.trim(),
    description: values.description_ar.trim(),
    title: buildTitle(values),
  };
}
