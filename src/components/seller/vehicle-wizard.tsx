"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import {
  emptyVehicleForm,
  formToPayload,
  validateStep1,
  validateStep2,
  validateStep3,
  validateStep4,
  validateImages,
  validateDocuments,
  vehicleRowToForm,
  type FieldErrors,
  type VehicleFormValues,
} from "@/lib/validation/vehicle";
import {
  ACCIDENT_HISTORY_OPTIONS,
  BODY_TYPE_OPTIONS,
  COLOR_OPTIONS,
  COMPONENT_STATUS_OPTIONS,
  CONDITION_OPTIONS,
  CYLINDER_OPTIONS,
  DOOR_OPTIONS,
  DRIVE_OPTIONS,
  ENGINE_SIZE_UNIT_OPTIONS,
  FEATURE_OPTIONS,
  FUEL_OPTIONS,
  IMPORT_STATUS_OPTIONS,
  MAKE_OPTIONS,
  MAX_VEHICLE_IMAGES,
  MIN_VEHICLE_IMAGES,
  ODOMETER_UNIT_OPTIONS,
  REGIONAL_SPECS_OPTIONS,
  REQUIRED_DOC_TYPES,
  SAUDI_CITIES,
  SEAT_OPTIONS,
  SERVICE_HISTORY_OPTIONS,
  TRANSMISSION_OPTIONS,
  yearOptions,
} from "@/lib/vehicle-constants";
import { vehicleLabel } from "@/lib/vehicle-labels";
import { createClientOptional } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { useAuth } from "@/components/providers/auth-provider";
import { vehicleService } from "@/services/vehicle-service";
import {
  vehicleMediaRepository,
  type VehicleMedia,
} from "@/repositories/vehicle-media-repository";
import {
  vehicleDocumentRepository,
  type VehicleDocument,
} from "@/repositories/vehicle-document-repository";
import type { DocType } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { AuthMessage } from "@/components/auth/auth-message";
import { cn } from "@/lib/utils";
import {
  Camera,
  CheckCircle2,
  GripVertical,
  ImagePlus,
  Play,
  Star,
  Trash2,
  Upload,
  Video,
  type LucideIcon,
} from "lucide-react";
import type { VehicleMediaCategory } from "@/lib/vehicle-constants";
import { userFacingError } from "@/lib/errors/user-facing-error";

const STEPS = [
  "البيانات الأساسية",
  "المواصفات الفنية",
  "حالة المركبة",
  "المزايا والوصف",
  "الصور",
  "المستندات",
];

const DOC_LABELS: Record<string, string> = {
  registration: "الاستمارة",
  inspection: "الفحص",
  ownership: "الملكية",
  other: "مستند إضافي",
};

const MEDIA_CATEGORY_LABELS: Record<VehicleMediaCategory, string> = {
  exterior: "صور خارجية",
  interior: "صور داخلية",
  engine: "صور المحرك",
  other: "صور إضافية",
};

const IMAGE_UPLOAD_OPTIONS: Array<{
  category: VehicleMediaCategory;
  title: string;
  hint: string;
  icon: LucideIcon;
}> = [
  { category: "exterior", title: "إضافة صور خارجية", hint: "الأمام، الخلف والجوانب", icon: Camera },
  { category: "interior", title: "إضافة صور داخلية", hint: "المقاعد، الطبلون والمقصورة", icon: ImagePlus },
  { category: "engine", title: "إضافة صور المحرك", hint: "صورة واضحة لحجرة المحرك", icon: Camera },
];

type Props = { vehicleId?: string };

export function VehicleWizard({ vehicleId: initialId }: Props) {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [step, setStep] = useState(0);
  const form = useForm<VehicleFormValues>({
    defaultValues: emptyVehicleForm(),
    mode: "onBlur",
  });
  const { register, getValues, setValue, watch, reset } = form;
  const values = watch();
  const [vehicleId, setVehicleId] = useState<string | undefined>(initialId);
  const [media, setMedia] = useState<VehicleMedia[]>([]);
  const [documents, setDocuments] = useState<VehicleDocument[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [banner, setBanner] = useState<{
    type: "error" | "success" | "info";
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [loadingVehicle, setLoadingVehicle] = useState(Boolean(initialId));
  const [submitted, setSubmitted] = useState(false);

  const client = useMemo(() => createClientOptional(), []);
  const features = watch("features") ?? [];
  const hasWarranty = watch("has_warranty");
  const imageMedia = useMemo(
    () => media.filter((item) => item.media_type === "image"),
    [media],
  );
  const videoMedia = useMemo(
    () => media.find((item) => item.media_type === "video") ?? null,
    [media],
  );

  const reloadMediaDocs = useCallback(
    async (id: string) => {
      if (!client) return;
      const [m, d] = await Promise.all([
        vehicleMediaRepository.listByVehicle(client, id),
        vehicleDocumentRepository.listByVehicle(client, id),
      ]);
      setMedia(m);
      setDocuments(d);
      return { media: m, documents: d };
    },
    [client],
  );

  useEffect(() => {
    if (!initialId || !client || !user) {
      setLoadingVehicle(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const bundle = await vehicleService.getVehicleBundle(client, initialId);
        if (cancelled || !bundle) return;
        if (bundle.vehicle.seller_id !== user.id) {
          setBanner({ type: "error", text: "غير مصرح" });
          return;
        }
        reset(vehicleRowToForm(bundle.vehicle));
        setMedia(bundle.media);
        setDocuments(bundle.documents);
        setVehicleId(bundle.vehicle.id);
      } catch {
        setBanner({ type: "error", text: "تعذر تحميل السيارة" });
      } finally {
        if (!cancelled) setLoadingVehicle(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialId, client, user, reset]);

  async function ensureVehicleSaved(): Promise<string> {
    if (!user) throw new Error("يلزم تسجيل الدخول");
    if (!client) throw new Error("تعذر حفظ البيانات الآن");
    const current = getValues();
    if (vehicleId) {
      await vehicleService.saveDraft(client, user.id, current, vehicleId);
      return vehicleId;
    }
    const row = await vehicleService.saveDraft(client, user.id, current);
    setVehicleId(row.id);
    return row.id;
  }

  function validateCurrentStep(): boolean {
    const current = getValues();
    let e: FieldErrors = {};
    if (step === 0) e = validateStep1(current);
    if (step === 1) e = validateStep2(current);
    if (step === 2) e = validateStep3(current);
    if (step === 3) e = validateStep4(current);
    if (step === 4) e = validateImages(imageMedia.length, false);
    if (step === 5)
      e = validateDocuments(
        documents.map((d) => d.doc_type),
        false,
      );
    setErrors(e);
    const firstError = Object.values(e)[0];
    if (firstError) {
      setBanner({ type: "error", text: firstError });
      return false;
    }
    return true;
  }

  async function goNext() {
    if (!validateCurrentStep()) return;
    setBusy(true);
    setBanner(null);
    try {
      if (step <= 3) {
        const id = await ensureVehicleSaved();
        setVehicleId(id);
      }
      setStep((s) => Math.min(s + 1, STEPS.length - 1));
    } catch (err) {
      setBanner({
        type: "error",
        text: userFacingError(err, "تعذر حفظ المواصفات. راجع الخانات الموضحة وحاول مرة ثانية."),
      });
    } finally {
      setBusy(false);
    }
  }

  async function saveDraft() {
    setBusy(true);
    setBanner(null);
    try {
      const id = await ensureVehicleSaved();
      setBanner({ type: "success", text: "تم حفظ المسودة" });
      if (!initialId) {
        router.replace(`/dashboard/vehicles/${id}/edit`);
      }
    } catch (err) {
      setBanner({
        type: "error",
        text: userFacingError(err, "تعذر حفظ المسودة. راجع البيانات وحاول مرة ثانية."),
      });
    } finally {
      setBusy(false);
    }
  }

  async function submitReview() {
    if (!user || !client) return;
    const current = getValues();
    const e = {
      ...validateStep1(current),
      ...validateStep2(current),
      ...validateStep3(current),
      ...validateStep4(current),
      ...validateImages(imageMedia.length, true),
      ...validateDocuments(
        documents.map((d) => d.doc_type),
        true,
      ),
    };
    setErrors(e);
    if (Object.keys(e).length) {
      setBanner({
        type: "error",
        text: Object.values(e)[0] || "أكمل الحقول المطلوبة",
      });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      const id = await ensureVehicleSaved();
      await vehicleService.submitForReview(client, user.id, current, id);
      setBanner({ type: "success", text: "تم الإرسال للمراجعة" });
      router.push("/dashboard/vehicles?status=pending_review");
      router.refresh();
    } catch (err) {
      setBanner({
        type: "error",
        text: userFacingError(err, "تعذر إرسال السيارة للمراجعة. راجع البيانات وحاول مرة ثانية."),
      });
    } finally {
      setBusy(false);
    }
  }

  async function onImagesSelected(
    files: FileList | null,
    category: VehicleMediaCategory,
  ) {
    // FileList is live: clearing the native input also empties it. Snapshot the
    // selected File objects before the first await so the upload cannot lose
    // its selection while the draft is being saved.
    const selectedFiles = Array.from(files ?? []);
    if (!selectedFiles.length || !user || !client) return;
    setBusy(true);
    setBanner(null);
    try {
      const id = await ensureVehicleSaved();
      const remaining = MAX_VEHICLE_IMAGES - imageMedia.length;
      const uploadedIds: string[] = [];
      for (const file of selectedFiles.slice(0, remaining)) {
        const uploaded = await vehicleService.uploadImage(client, user.id, id, file, category);
        uploadedIds.push(uploaded.id);
      }
      const refreshed = await reloadMediaDocs(id);
      const confirmed = refreshed?.media.filter((item) => uploadedIds.includes(item.id)) ?? [];
      if (!uploadedIds.length || confirmed.length !== uploadedIds.length) {
        throw new Error("تم استلام الملف، لكن تعذر تأكيد حفظ الصورة. حدّث الصفحة وحاول مرة ثانية.");
      }
      setBanner({
        type: "success",
        text: uploadedIds.length === 1 ? "تم رفع الصورة وظهرت في المعرض." : `تم رفع ${uploadedIds.length} صور وظهرت في المعرض.`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: userFacingError(err, "تعذر رفع الصورة. تحقق من الصيغة والحجم وحاول مرة ثانية."),
      });
    } finally {
      setBusy(false);
    }
  }

  async function onVideoSelected(file: File | null) {
    if (!file || !user || !client) return;
    setBusy(true);
    setBanner(null);
    try {
      const id = await ensureVehicleSaved();
      const uploaded = await vehicleService.uploadVideo(client, user.id, id, file);
      const refreshed = await reloadMediaDocs(id);
      if (!refreshed?.media.some((item) => item.id === uploaded.id && item.media_type === "video")) {
        throw new Error("تم استلام الملف، لكن تعذر تأكيد حفظ الفيديو. حدّث الصفحة وحاول مرة ثانية.");
      }
      setBanner({ type: "success", text: "تم رفع الفيديو وظهر في المعاينة." });
    } catch (err) {
      setBanner({
        type: "error",
        text: userFacingError(err, "تعذر رفع الفيديو. تحقق من الصيغة والحجم وحاول مرة ثانية."),
      });
    } finally {
      setBusy(false);
    }
  }

  async function onDocSelected(docType: DocType, file: File | null) {
    if (!file || !user || !client) return;
    setBusy(true);
    setBanner(null);
    try {
      const id = await ensureVehicleSaved();
      await vehicleService.uploadDocument(client, user.id, id, file, docType);
      await reloadMediaDocs(id);
    } catch (err) {
      setBanner({
        type: "error",
        text: userFacingError(err, "تعذر رفع المستند. تحقق من الصيغة والحجم وحاول مرة ثانية."),
      });
    } finally {
      setBusy(false);
    }
  }

  async function removeMedia(id: string) {
    if (!vehicleId || !client) return;
    setBusy(true);
    try {
      await vehicleMediaRepository.delete(client, id);
      await reloadMediaDocs(vehicleId);
    } catch (err) {
      setBanner({
        type: "error",
        text: userFacingError(err, "تعذر حذف الملف الآن. حاول مرة ثانية."),
      });
    } finally {
      setBusy(false);
    }
  }

  async function setCover(id: string) {
    if (!vehicleId || !client) return;
    await vehicleMediaRepository.setCover(client, vehicleId, id);
    await reloadMediaDocs(vehicleId);
  }

  async function onDropReorder(targetId: string) {
    if (!dragId || !vehicleId || dragId === targetId || !client) return;
    const ids = imageMedia.map((m) => m.id);
    const from = ids.indexOf(dragId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    ids.splice(from, 1);
    ids.splice(to, 0, dragId);
    const orderedIds = [...ids, ...media.filter((m) => m.media_type === "video").map((m) => m.id)];
    setMedia((prev) => {
      const map = new Map(prev.map((m) => [m.id, m]));
      return orderedIds.map((id, i) => ({ ...map.get(id)!, sort_order: i }));
    });
    await vehicleMediaRepository.reorder(client, orderedIds);
    setDragId(null);
  }

  function toggleFeature(value: string) {
    const next = features.includes(value)
      ? features.filter((f) => f !== value)
      : [...features, value];
    setValue("features", next, { shouldDirty: true });
  }

  if (!isSupabaseConfigured()) {
    return (
      <AuthMessage type="info">خدمة إضافة السيارات غير متاحة الآن. حاول مرة ثانية بعد قليل.</AuthMessage>
    );
  }
  if (authLoading || loadingVehicle) {
    return <p className="text-sm text-muted-foreground">جاري التحميل…</p>;
  }
  if (!user) {
    return (
      <AuthMessage type="info">
        سجّل الدخول لإضافة سيارة.{" "}
        <a href="/login" className="font-bold text-primary underline">
          دخول
        </a>
      </AuthMessage>
    );
  }

  if (submitted) {
    return (
      <Card className="overflow-hidden border-primary/20 shadow-card">
        <CardContent className="p-6 text-center sm:p-10">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-100 text-3xl text-emerald-700">✓</span>
          <h2 className="mt-5 text-2xl font-black">تم استلام طلبك بنجاح</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-muted-foreground">
            تم استلام طلب إضافة السيارة بنجاح، وسيتم مراجعته قبل نشرها.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <Button type="button" onClick={() => router.push("/dashboard/vehicles")}>عرض سياراتي</Button>
            <Button type="button" variant="outline" onClick={() => { reset(emptyVehicleForm()); setMedia([]); setDocuments([]); setVehicleId(undefined); setSubmitted(false); setStep(0); }}>إضافة سيارة أخرى</Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <ol className="flex flex-wrap gap-2">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-bold",
              i === step
                ? "border-primary bg-primary text-primary-foreground"
                : i < step
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "text-muted-foreground",
            )}
          >
            {i + 1}. {label}
          </li>
        ))}
      </ol>

      {banner ? (
        <AuthMessage type={banner.type}>{banner.text}</AuthMessage>
      ) : null}

      <Card>
        <CardContent className="space-y-4 p-5 sm:p-6">
          {step === 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="الماركة" error={errors.make}>
                <SelectNative
                  options={MAKE_OPTIONS.map((m) => ({ value: m, label: m }))}
                  value={values.make}
                  onChange={(v) => setValue("make", v)}
                />
              </Field>
              <Field label="الموديل" error={errors.model}>
                <Input {...register("model")} />
              </Field>
              <Field label="السنة" error={errors.year}>
                <SelectNative
                  options={yearOptions().map((y) => ({
                    value: String(y),
                    label: String(y),
                  }))}
                  value={values.year}
                  onChange={(v) => setValue("year", v)}
                />
              </Field>
              <Field label="الفئة / التريم" error={errors.trim}>
                <Input {...register("trim")} placeholder="مثال: فل كامل" />
              </Field>
              <Field label="نوع الهيكل" error={errors.body_type}>
                <SelectNative
                  options={BODY_TYPE_OPTIONS.map((o) => ({
                    value: o,
                    label: vehicleLabel(o),
                  }))}
                  value={values.body_type}
                  onChange={(v) => setValue("body_type", v)}
                />
              </Field>
              <Field label="اللون الخارجي" error={errors.exterior_color}>
                <SelectNative
                  options={COLOR_OPTIONS.map((o) => ({
                    value: o,
                    label: vehicleLabel(o),
                  }))}
                  value={values.exterior_color}
                  onChange={(v) => setValue("exterior_color", v)}
                />
              </Field>
              <Field label="اللون الداخلي" error={errors.interior_color}>
                <SelectNative
                  options={COLOR_OPTIONS.map((o) => ({
                    value: o,
                    label: vehicleLabel(o),
                  }))}
                  value={values.interior_color}
                  onChange={(v) => setValue("interior_color", v)}
                />
              </Field>
              <Field label="رقم الهيكل (VIN)" error={errors.vin}>
                <Input dir="ltr" maxLength={17} {...register("vin")} />
              </Field>
              <Field label="رقم اللوحة (اختياري)" error={errors.plate_number}>
                <Input {...register("plate_number")} />
              </Field>
              <Field label="قراءة العداد" error={errors.odometer_value}>
                <Input type="number" min={0} max={10_000_000} step={1} inputMode="numeric" {...register("odometer_value")} />
              </Field>
              <Field label="وحدة العداد" error={errors.odometer_unit}>
                <RadioRow
                  name="odometer_unit"
                  value={values.odometer_unit}
                  onChange={(v) =>
                    setValue("odometer_unit", v as "km" | "miles")
                  }
                  options={ODOMETER_UNIT_OPTIONS.map((o) => ({
                    value: o,
                    label: o === "km" ? "كم" : "ميل",
                  }))}
                />
              </Field>
              <Field label="المدينة" error={errors.city}>
                <SelectNative
                  options={SAUDI_CITIES.map((c) => ({ value: c, label: c }))}
                  value={values.city}
                  onChange={(v) => setValue("city", v)}
                />
              </Field>
              <Field label="حالة الاستيراد" error={errors.import_status}>
                <SelectNative
                  options={IMPORT_STATUS_OPTIONS.map((o) => ({
                    value: o,
                    label: vehicleLabel(o),
                  }))}
                  value={values.import_status}
                  onChange={(v) => setValue("import_status", v)}
                />
              </Field>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="ناقل الحركة" error={errors.transmission}>
                <SelectNative
                  options={TRANSMISSION_OPTIONS.map((o) => ({
                    value: o,
                    label: vehicleLabel(o),
                  }))}
                  value={values.transmission}
                  onChange={(v) => setValue("transmission", v)}
                />
              </Field>
              <Field label="نوع الوقود" error={errors.fuel_type}>
                <SelectNative
                  options={FUEL_OPTIONS.map((o) => ({
                    value: o,
                    label: vehicleLabel(o),
                  }))}
                  value={values.fuel_type}
                  onChange={(v) => setValue("fuel_type", v)}
                />
              </Field>
              <Field label="نظام الدفع" error={errors.drive_type}>
                <SelectNative
                  options={DRIVE_OPTIONS.map((o) => ({
                    value: o,
                    label: vehicleLabel(o),
                  }))}
                  value={values.drive_type}
                  onChange={(v) => setValue("drive_type", v)}
                />
              </Field>
              <Field label="سعة المحرك" error={errors.engine_size}>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    step={values.engine_size_unit === "cc" ? 1 : 0.1}
                    min={0.1}
                    max={values.engine_size_unit === "cc" ? 20_000 : 20}
                    inputMode="decimal"
                    className="flex-1"
                    {...register("engine_size")}
                    placeholder="2.5"
                  />
                  <select
                    className="h-11 w-24 rounded-lg border border-input bg-card px-2 text-sm"
                    value={values.engine_size_unit}
                    onChange={(e) =>
                      setValue(
                        "engine_size_unit",
                        e.target.value as "L" | "cc",
                      )
                    }
                  >
                    {ENGINE_SIZE_UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </Field>
              <Field label="قوة المحرك (حصان)" error={errors.engine_power_hp}>
                <Input type="number" min={0} max={5_000} step={1} inputMode="numeric" {...register("engine_power_hp")} />
              </Field>
              <Field label="عدد السلندرات" error={errors.cylinders}>
                <SelectNative
                  options={CYLINDER_OPTIONS.map((n) => ({
                    value: String(n),
                    label: n === 0 ? "كهرباء / بدون" : String(n),
                  }))}
                  value={values.cylinders}
                  onChange={(v) => setValue("cylinders", v)}
                />
              </Field>
              <Field label="عدد الأبواب" error={errors.doors}>
                <SelectNative
                  options={DOOR_OPTIONS.map((n) => ({
                    value: String(n),
                    label: String(n),
                  }))}
                  value={values.doors}
                  onChange={(v) => setValue("doors", v)}
                />
              </Field>
              <Field label="عدد المقاعد" error={errors.seats}>
                <SelectNative
                  options={SEAT_OPTIONS.map((n) => ({
                    value: String(n),
                    label: String(n),
                  }))}
                  value={values.seats}
                  onChange={(v) => setValue("seats", v)}
                />
              </Field>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="الحالة العامة" error={errors.condition}>
                <SelectNative
                  options={CONDITION_OPTIONS.map((o) => ({
                    value: o,
                    label: vehicleLabel(o),
                  }))}
                  value={values.condition}
                  onChange={(v) =>
                    setValue("condition", v as VehicleFormValues["condition"])
                  }
                />
              </Field>
              <Field label="المواصفات الإقليمية" error={errors.regional_specs}>
                <SelectNative
                  options={REGIONAL_SPECS_OPTIONS.map((o) => ({
                    value: o,
                    label: vehicleLabel(o),
                  }))}
                  value={values.regional_specs}
                  onChange={(v) => setValue("regional_specs", v)}
                />
              </Field>
              <Field label="عدد المفاتيح" error={errors.keys_count}>
                <Input type="number" min={0} max={10} step={1} inputMode="numeric" {...register("keys_count")} />
              </Field>
              <Field label="عدد الملاك السابقين" error={errors.owners_count}>
                <Input type="number" min={0} max={20} step={1} inputMode="numeric" {...register("owners_count")} />
              </Field>
              <Field label="سجل الصيانة" error={errors.service_history}>
                <SelectNative
                  options={SERVICE_HISTORY_OPTIONS.map((o) => ({
                    value: o,
                    label: vehicleLabel(o),
                  }))}
                  value={values.service_history}
                  onChange={(v) => setValue("service_history", v)}
                />
              </Field>
              <Field label="سجل الحوادث" error={errors.accident_history}>
                <SelectNative
                  options={ACCIDENT_HISTORY_OPTIONS.map((o) => ({
                    value: o,
                    label: vehicleLabel(o),
                  }))}
                  value={values.accident_history}
                  onChange={(v) => setValue("accident_history", v)}
                />
              </Field>
              <Field label="حالة الدهان" error={errors.paint_status}>
                <SelectNative
                  options={COMPONENT_STATUS_OPTIONS.map((o) => ({
                    value: o,
                    label: vehicleLabel(o),
                  }))}
                  value={values.paint_status}
                  onChange={(v) => setValue("paint_status", v)}
                />
              </Field>
              <Field label="حالة الهيكل (الشاصي)" error={errors.chassis_status}>
                <SelectNative
                  options={COMPONENT_STATUS_OPTIONS.map((o) => ({
                    value: o,
                    label: vehicleLabel(o),
                  }))}
                  value={values.chassis_status}
                  onChange={(v) => setValue("chassis_status", v)}
                />
              </Field>
              <Field label="حالة المحرك" error={errors.engine_status}>
                <SelectNative
                  options={COMPONENT_STATUS_OPTIONS.map((o) => ({
                    value: o,
                    label: vehicleLabel(o),
                  }))}
                  value={values.engine_status}
                  onChange={(v) => setValue("engine_status", v)}
                />
              </Field>
              <Field label="حالة القير" error={errors.gearbox_status}>
                <SelectNative
                  options={COMPONENT_STATUS_OPTIONS.map((o) => ({
                    value: o,
                    label: vehicleLabel(o),
                  }))}
                  value={values.gearbox_status}
                  onChange={(v) => setValue("gearbox_status", v)}
                />
              </Field>
              <Field label="الضمان" error={errors.has_warranty}>
                <RadioRow
                  name="has_warranty"
                  value={hasWarranty}
                  onChange={(v) =>
                    setValue("has_warranty", v as "yes" | "no")
                  }
                  options={[
                    { value: "yes", label: "نعم" },
                    { value: "no", label: "لا" },
                  ]}
                />
              </Field>
              {hasWarranty === "yes" ? (
                <Field label="تفاصيل الضمان" error={errors.warranty_details}>
                  <Input
                    {...register("warranty_details")}
                    placeholder="الوكالة / المدة المتبقية"
                  />
                </Field>
              ) : null}
              <Field
                label="انتهاء الاستمارة"
                error={errors.registration_expiry}
              >
                <Input type="date" dir="ltr" {...register("registration_expiry")} />
              </Field>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-6">
              <div>
                <p className="mb-3 text-sm font-bold">المزايا والخيارات</p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {FEATURE_OPTIONS.map((f) => {
                    const checked = features.includes(f.value);
                    return (
                      <label
                        key={f.value}
                        className={cn(
                          "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors",
                          checked
                            ? "border-primary bg-primary/10"
                            : "hover:bg-muted/50",
                        )}
                      >
                        <input
                          type="checkbox"
                          className="size-4 accent-primary"
                          checked={checked}
                          onChange={() => toggleFeature(f.value)}
                        />
                        <span>{f.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <Field label="وصف السيارة" error={errors.description_ar}>
                <Textarea rows={5} {...register("description_ar")} />
              </Field>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-6">
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-black">صور وفيديو السيارة</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      أضف صورًا واضحة من كل الزوايا؛ أول صورة مرفوعة تصبح الغلاف ويمكنك تغييرها.
                    </p>
                  </div>
                  <span className="rounded-full bg-background px-3 py-1.5 text-sm font-bold shadow-sm">
                    {imageMedia.length} / {MAX_VEHICLE_IMAGES} صورة
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="size-4 text-emerald-600" /> الحد الأدنى {MIN_VEHICLE_IMAGES} صور</span>
                  <span>JPEG أو PNG أو WebP · حتى 5 ميجابايت للصورة</span>
                  <span><GripVertical className="inline size-4" /> اسحب الصور لإعادة الترتيب</span>
                </div>
              </div>
              {errors.images ? (
                <p className="text-sm font-medium text-destructive">
                  {errors.images}
                </p>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-3">
                {IMAGE_UPLOAD_OPTIONS.map(({ category, title, hint, icon: Icon }) => {
                  const inputId = `vehicle-${category}-images`;
                  const disabled = busy || imageMedia.length >= MAX_VEHICLE_IMAGES;
                  return (
                    <div key={category} className={cn("relative rounded-2xl border-2 border-dashed p-4 transition", disabled ? "opacity-55" : "hover:border-primary hover:bg-primary/5")}>
                      <input
                        id={inputId}
                        className="sr-only"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        onChange={(event) => {
                          void onImagesSelected(event.target.files, category);
                          event.currentTarget.value = "";
                        }}
                        disabled={disabled}
                      />
                      <label htmlFor={inputId} className={cn("flex min-h-28 flex-col items-center justify-center text-center", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
                        <span className="grid size-11 place-items-center rounded-full bg-primary/10 text-primary"><Icon className="size-5" /></span>
                        <span className="mt-3 text-sm font-black">{title}</span>
                        <span className="mt-1 text-xs text-muted-foreground">{hint}</span>
                      </label>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl border p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Video className="size-5" /></span>
                    <div>
                      <p className="text-sm font-black">فيديو السيارة (اختياري)</p>
                      <p className="mt-1 text-xs text-muted-foreground">فيديو واحد MP4 أو WebM · حتى 50 ميجابايت</p>
                    </div>
                  </div>
                  {videoMedia ? (
                    <Button type="button" variant="outline" onClick={() => void removeMedia(videoMedia.id)} disabled={busy}>
                      <Trash2 className="size-4" /> حذف الفيديو
                    </Button>
                  ) : (
                    <>
                      <input
                        id="vehicle-video"
                        className="sr-only"
                        type="file"
                        accept="video/mp4,video/webm"
                        onChange={(event) => {
                          void onVideoSelected(event.target.files?.[0] ?? null);
                          event.currentTarget.value = "";
                        }}
                        disabled={busy}
                      />
                      <Button type="button" asChild disabled={busy}>
                        <label htmlFor="vehicle-video" className="cursor-pointer"><Play className="size-4" /> إضافة فيديو</label>
                      </Button>
                    </>
                  )}
                </div>
                {videoMedia ? <video className="mt-4 aspect-video max-h-96 w-full rounded-xl bg-black object-contain" src={videoMedia.url} controls playsInline preload="metadata" /> : null}
              </div>

              {imageMedia.length ? <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-black">الصور المرفوعة</h3><span className="text-xs text-muted-foreground">اختر صورة الغلاف واسحب لتغيير الترتيب</span></div> : null}
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {imageMedia.map((m, index) => (
                  <li
                    key={m.id}
                    draggable
                    onDragStart={() => setDragId(m.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => void onDropReorder(m.id)}
                    className="group relative overflow-hidden rounded-xl border bg-muted shadow-sm"
                  >
                    <span className="absolute start-2 top-2 z-10 grid size-8 cursor-grab place-items-center rounded-full bg-black/65 text-white" title="اسحب لإعادة الترتيب"><GripVertical className="size-4" /></span>
                    <span className="absolute end-2 top-2 z-10 rounded-full bg-black/65 px-2 py-1 text-[10px] font-bold text-white">{index + 1}</span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={m.url}
                      alt={`${MEDIA_CATEGORY_LABELS[m.media_category]} ${index + 1}`}
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <div className="flex flex-wrap gap-1 p-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={m.is_cover ? "default" : "outline"}
                        onClick={() => void setCover(m.id)}
                      >
                        <Star className="size-3.5" /> {m.is_cover ? "صورة الغلاف" : "تعيين كغلاف"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => void removeMedia(m.id)}
                      >
                        <Trash2 className="size-3.5" /> حذف
                      </Button>
                      <span className="basis-full text-[10px] font-medium text-muted-foreground">{MEDIA_CATEGORY_LABELS[m.media_category]}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {step === 5 ? (
            <div className="space-y-4">
              {errors.documents ? (
                <p className="text-sm font-medium text-destructive">
                  {errors.documents}
                </p>
              ) : null}
              <p className="text-sm text-muted-foreground">
                مطلوب: الاستمارة · الفحص · الملكية
              </p>
              {[...REQUIRED_DOC_TYPES, "other" as const].map((type) => {
                const existing = documents.filter((d) => d.doc_type === type);
                const inputId = `vehicle-document-${type}`;
                return (
                  <div key={type} className="rounded-xl border p-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-sm font-bold">
                        {DOC_LABELS[type] ?? type}
                      </p>
                      <span className="text-xs text-muted-foreground">
                        {existing.length} ملف
                      </span>
                    </div>
                    <input
                      id={inputId}
                      className="sr-only"
                      type="file"
                      accept="application/pdf,image/jpeg,image/png"
                      onChange={(event) => {
                        void onDocSelected(
                          type as DocType,
                          event.target.files?.[0] ?? null,
                        );
                        event.currentTarget.value = "";
                      }}
                      disabled={busy}
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <Button type="button" variant="outline" asChild disabled={busy}>
                        <label
                          htmlFor={inputId}
                          className={cn(busy ? "cursor-not-allowed" : "cursor-pointer")}
                          aria-disabled={busy}
                        >
                          <Upload className="size-4" />
                          اختر ملفًا
                        </label>
                      </Button>
                      <span className="text-xs text-muted-foreground">
                        PDF أو JPG أو PNG · حتى 10 ميجابايت
                      </span>
                    </div>
                    <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                      {existing.map((d) => (
                        <li key={d.id}>{d.file_name || d.url}</li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={busy || step === 0}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
        >
          السابق
        </Button>
        {step < STEPS.length - 1 ? (
          <Button type="button" disabled={busy} onClick={() => void goNext()}>
            التالي
          </Button>
        ) : null}
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={() => void saveDraft()}
        >
          حفظ مسودة
        </Button>
        <Button
          type="button"
          disabled={busy}
          onClick={() => void submitReview()}
        >
          إرسال للمراجعة
        </Button>
      </div>

      <span className="sr-only">{formToPayload(values).title}</span>
    </div>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-destructive">{error}</p>
      ) : null}
    </div>
  );
}

function SelectNative({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <select
      className="flex h-11 w-full rounded-lg border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">— اختر —</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function RadioRow({
  name,
  value,
  onChange,
  options,
}: {
  name: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div className="flex flex-wrap gap-3 pt-1">
      {options.map((o) => (
        <label
          key={o.value}
          className={cn(
            "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm",
            value === o.value
              ? "border-primary bg-primary/10 font-bold"
              : "border-input",
          )}
        >
          <input
            type="radio"
            name={name}
            className="accent-primary"
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}
