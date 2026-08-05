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

type Props = { vehicleId?: string };

export function VehicleWizard({ vehicleId: initialId }: Props) {
  const router = useRouter();
  const { user, loading: authLoading, isPresentationAccount } = useAuth();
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

  const reloadMediaDocs = useCallback(
    async (id: string) => {
      if (!client) return;
      const [m, d] = await Promise.all([
        vehicleMediaRepository.listByVehicle(client, id),
        vehicleDocumentRepository.listByVehicle(client, id),
      ]);
      setMedia(m);
      setDocuments(d);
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
    if (isPresentationAccount) {
      const id = vehicleId ?? `vehicle-${Date.now()}`;
      setVehicleId(id);
      return id;
    }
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
    if (step === 4) e = validateImages(media.length, false);
    if (step === 5)
      e = validateDocuments(
        documents.map((d) => d.doc_type),
        false,
      );
    setErrors(e);
    return Object.keys(e).length === 0;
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
        text: err instanceof Error ? err.message : "خطأ",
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
      if (!initialId && !isPresentationAccount) {
        router.replace(`/dashboard/vehicles/${id}/edit`);
      }
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "خطأ",
      });
    } finally {
      setBusy(false);
    }
  }

  async function submitReview() {
    if (!user || (!client && !isPresentationAccount)) return;
    const current = getValues();
    const e = {
      ...validateStep1(current),
      ...validateStep2(current),
      ...validateStep3(current),
      ...validateStep4(current),
      ...validateImages(media.length, true),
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
      if (isPresentationAccount) {
        window.localStorage.setItem(
          "mazadtar:submitted-vehicle",
          JSON.stringify({
            id,
            title: `${current.make} ${current.model} ${current.year}`,
            city: current.city,
            year: current.year,
            status: "pending_review",
            submittedAt: new Date().toISOString(),
          }),
        );
        setBanner({
          type: "success",
          text: "تم استلام طلب إضافة السيارة بنجاح، وسيتم مراجعته قبل نشرها.",
        });
        setSubmitted(true);
        return;
      }
      await vehicleService.submitForReview(client!, user.id, current, id);
      setBanner({ type: "success", text: "تم الإرسال للمراجعة" });
      router.push("/dashboard/vehicles?status=pending_review");
      router.refresh();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "خطأ",
      });
    } finally {
      setBusy(false);
    }
  }

  async function onImagesSelected(files: FileList | null) {
    if (!files?.length || !user || (!client && !isPresentationAccount)) return;
    setBusy(true);
    setBanner(null);
    try {
      const id = await ensureVehicleSaved();
      if (isPresentationAccount) {
        const selected = Array.from(files).slice(
          0,
          Math.max(0, MAX_VEHICLE_IMAGES - media.length),
        );
        const createdAt = new Date().toISOString();
        setMedia((current) => [
          ...current,
          ...selected.map((file, index) => ({
            id: `image-${Date.now()}-${index}`,
            vehicle_id: id,
            url: URL.createObjectURL(file),
            sort_order: current.length + index,
            is_cover: current.length === 0 && index === 0,
            media_type: "image" as const,
            created_at: createdAt,
          })),
        ]);
        setBanner({ type: "success", text: "تم رفع الصور بنجاح" });
        return;
      }
      for (const file of Array.from(files)) {
        if (media.length >= MAX_VEHICLE_IMAGES) break;
        await vehicleService.uploadImage(client!, user.id, id, file);
      }
      await reloadMediaDocs(id);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "رفع الصورة فشل",
      });
    } finally {
      setBusy(false);
    }
  }

  async function onDocSelected(docType: DocType, file: File | null) {
    if (!file || !user || (!client && !isPresentationAccount)) return;
    setBusy(true);
    setBanner(null);
    try {
      const id = await ensureVehicleSaved();
      if (isPresentationAccount) {
        setDocuments((current) => [
          ...current.filter((document) => document.doc_type !== docType),
          {
            id: `document-${docType}-${Date.now()}`,
            vehicle_id: id,
            uploaded_by: user.id,
            doc_type: docType,
            url: "#",
            file_name: file.name,
            created_at: new Date().toISOString(),
          },
        ]);
        setBanner({ type: "success", text: "تم رفع المستند بنجاح" });
        return;
      }
      await vehicleService.uploadDocument(client!, user.id, id, file, docType);
      await reloadMediaDocs(id);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "رفع المستند فشل",
      });
    } finally {
      setBusy(false);
    }
  }

  async function removeMedia(id: string) {
    if (!vehicleId || (!client && !isPresentationAccount)) return;
    setBusy(true);
    try {
      if (isPresentationAccount) {
        setMedia((current) => current.filter((item) => item.id !== id));
        return;
      }
      await vehicleMediaRepository.delete(client!, id);
      await reloadMediaDocs(vehicleId);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "خطأ",
      });
    } finally {
      setBusy(false);
    }
  }

  async function setCover(id: string) {
    if (!vehicleId || (!client && !isPresentationAccount)) return;
    if (isPresentationAccount) {
      setMedia((current) =>
        current.map((item) => ({ ...item, is_cover: item.id === id })),
      );
      return;
    }
    await vehicleMediaRepository.setCover(client!, vehicleId, id);
    await reloadMediaDocs(vehicleId);
  }

  async function onDropReorder(targetId: string) {
    if (!dragId || !vehicleId || dragId === targetId || (!client && !isPresentationAccount)) return;
    const ids = media.map((m) => m.id);
    const from = ids.indexOf(dragId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    ids.splice(from, 1);
    ids.splice(to, 0, dragId);
    setMedia((prev) => {
      const map = new Map(prev.map((m) => [m.id, m]));
      return ids.map((id, i) => ({ ...map.get(id)!, sort_order: i }));
    });
    if (!isPresentationAccount) await vehicleMediaRepository.reorder(client!, ids);
    setDragId(null);
  }

  function toggleFeature(value: string) {
    const next = features.includes(value)
      ? features.filter((f) => f !== value)
      : [...features, value];
    setValue("features", next, { shouldDirty: true });
  }

  if (!isSupabaseConfigured() && !isPresentationAccount) {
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
                <Input type="number" min={0} {...register("odometer_value")} />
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
                    step="0.1"
                    min={0}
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
                <Input type="number" min={0} {...register("engine_power_hp")} />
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
                <Input type="number" min={0} {...register("keys_count")} />
              </Field>
              <Field label="عدد الملاك السابقين" error={errors.owners_count}>
                <Input type="number" min={0} {...register("owners_count")} />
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
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                الحد الأدنى {MIN_VEHICLE_IMAGES} · الأقصى {MAX_VEHICLE_IMAGES} ·
                اسحب لإعادة الترتيب
              </p>
              {errors.images ? (
                <p className="text-sm font-medium text-destructive">
                  {errors.images}
                </p>
              ) : null}
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) => void onImagesSelected(e.target.files)}
                disabled={busy || media.length >= MAX_VEHICLE_IMAGES}
              />
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {media.map((m) => (
                  <li
                    key={m.id}
                    draggable
                    onDragStart={() => setDragId(m.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => void onDropReorder(m.id)}
                    className="relative overflow-hidden rounded-xl border bg-muted"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={m.url}
                      alt=""
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <div className="flex flex-wrap gap-1 p-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={m.is_cover ? "default" : "outline"}
                        onClick={() => void setCover(m.id)}
                      >
                        {m.is_cover ? "غلاف" : "تعيين غلاف"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => void removeMedia(m.id)}
                      >
                        حذف
                      </Button>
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
                    <Input
                      type="file"
                      accept="application/pdf,image/jpeg,image/png"
                      onChange={(e) =>
                        void onDocSelected(
                          type as DocType,
                          e.target.files?.[0] ?? null,
                        )
                      }
                      disabled={busy}
                    />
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
