"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  emptyVehicleForm,
  formToPayload,
  validateStep1,
  validateStep2,
  validateStep3,
  validateImages,
  validateDocuments,
  type FieldErrors,
  type VehicleFormValues,
} from "@/lib/validation/vehicle";
import {
  CONDITION_OPTIONS,
  DRIVE_OPTIONS,
  FUEL_OPTIONS,
  MAX_VEHICLE_IMAGES,
  MIN_VEHICLE_IMAGES,
  REQUIRED_DOC_TYPES,
  TRANSMISSION_OPTIONS,
} from "@/lib/vehicle-constants";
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
  "المواصفات",
  "الوصف",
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
  const { user, loading: authLoading } = useAuth();
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<VehicleFormValues>(emptyVehicleForm());
  const [vehicleId, setVehicleId] = useState<string | undefined>(initialId);
  const [media, setMedia] = useState<VehicleMedia[]>([]);
  const [documents, setDocuments] = useState<VehicleDocument[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [banner, setBanner] = useState<{ type: "error" | "success" | "info"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [loadingVehicle, setLoadingVehicle] = useState(Boolean(initialId));

  const client = useMemo(() => createClientOptional(), []);

  const setField = useCallback(
    <K extends keyof VehicleFormValues>(key: K, val: VehicleFormValues[K]) => {
      setValues((v) => ({ ...v, [key]: val }));
    },
    [],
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
        const v = bundle.vehicle;
        setValues({
          make: v.make ?? "",
          model: v.model ?? "",
          year: String(v.year ?? ""),
          trim: v.trim ?? "",
          color: v.color ?? "",
          vin: v.vin ?? "",
          plate_number: v.plate_number ?? "",
          mileage_km: String(v.mileage_km ?? ""),
          city: v.city ?? "",
          transmission: v.transmission ?? "",
          fuel_type: v.fuel_type ?? "",
          engine: v.engine ?? "",
          drive_type: v.drive_type ?? "",
          condition: v.condition ?? "",
          description_ar: v.description_ar || v.description || "",
          description_en: v.description_en ?? "",
        });
        setMedia(bundle.media);
        setDocuments(bundle.documents);
        setVehicleId(v.id);
      } catch {
        setBanner({ type: "error", text: "تعذر تحميل السيارة" });
      } finally {
        if (!cancelled) setLoadingVehicle(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialId, client, user]);

  async function ensureVehicleSaved(): Promise<string> {
    if (!client || !user) throw new Error("يلزم تسجيل الدخول");
    if (vehicleId) {
      await vehicleService.saveDraft(client, user.id, values, vehicleId);
      return vehicleId;
    }
    const row = await vehicleService.saveDraft(client, user.id, values);
    setVehicleId(row.id);
    return row.id;
  }

  function validateCurrentStep(): boolean {
    let e: FieldErrors = {};
    if (step === 0) e = validateStep1(values);
    if (step === 1) e = validateStep2(values);
    if (step === 2) e = validateStep3(values);
    if (step === 3) e = validateImages(media.length, false);
    if (step === 4) e = validateDocuments(documents.map((d) => d.doc_type), false);
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function goNext() {
    if (!validateCurrentStep()) return;
    setBusy(true);
    setBanner(null);
    try {
      if (step <= 2) {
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
      if (!initialId) {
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
    if (!client || !user) return;
    const e = {
      ...validateStep1(values),
      ...validateStep2(values),
      ...validateStep3(values),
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
      await vehicleService.submitForReview(client, user.id, values, id);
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
    if (!files?.length || !client || !user) return;
    setBusy(true);
    setBanner(null);
    try {
      const id = await ensureVehicleSaved();
      for (const file of Array.from(files)) {
        if (media.length >= MAX_VEHICLE_IMAGES) break;
        await vehicleService.uploadImage(client, user.id, id, file);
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
    if (!file || !client || !user) return;
    setBusy(true);
    setBanner(null);
    try {
      const id = await ensureVehicleSaved();
      await vehicleService.uploadDocument(client, user.id, id, file, docType);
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
    if (!client || !vehicleId) return;
    setBusy(true);
    try {
      await vehicleMediaRepository.delete(client, id);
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
    if (!client || !vehicleId) return;
    await vehicleMediaRepository.setCover(client, vehicleId, id);
    await reloadMediaDocs(vehicleId);
  }

  async function onDropReorder(targetId: string) {
    if (!dragId || !client || !vehicleId || dragId === targetId) return;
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
    await vehicleMediaRepository.reorder(client, ids);
    setDragId(null);
  }

  if (!isSupabaseConfigured()) {
    return <AuthMessage type="info">Supabase غير مُعدّ. أضف مفاتيح البيئة.</AuthMessage>;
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
                <Input value={values.make} onChange={(e) => setField("make", e.target.value)} />
              </Field>
              <Field label="الموديل" error={errors.model}>
                <Input value={values.model} onChange={(e) => setField("model", e.target.value)} />
              </Field>
              <Field label="السنة" error={errors.year}>
                <Input type="number" value={values.year} onChange={(e) => setField("year", e.target.value)} />
              </Field>
              <Field label="الفئة / التريم" error={errors.trim}>
                <Input value={values.trim} onChange={(e) => setField("trim", e.target.value)} />
              </Field>
              <Field label="اللون" error={errors.color}>
                <Input value={values.color} onChange={(e) => setField("color", e.target.value)} />
              </Field>
              <Field label="رقم الهيكل (VIN)" error={errors.vin}>
                <Input dir="ltr" value={values.vin} onChange={(e) => setField("vin", e.target.value)} maxLength={17} />
              </Field>
              <Field label="رقم اللوحة (اختياري)" error={errors.plate_number}>
                <Input value={values.plate_number} onChange={(e) => setField("plate_number", e.target.value)} />
              </Field>
              <Field label="الممشى (كم)" error={errors.mileage_km}>
                <Input type="number" value={values.mileage_km} onChange={(e) => setField("mileage_km", e.target.value)} />
              </Field>
              <Field label="المدينة" error={errors.city}>
                <Input value={values.city} onChange={(e) => setField("city", e.target.value)} />
              </Field>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="ناقل الحركة" error={errors.transmission}>
                <Select
                  value={values.transmission}
                  onChange={(v) => setField("transmission", v)}
                  options={TRANSMISSION_OPTIONS.map((o) => ({
                    value: o,
                    label:
                      o === "automatic" ? "أوتوماتيك" : o === "manual" ? "عادي" : "CVT",
                  }))}
                />
              </Field>
              <Field label="نوع الوقود" error={errors.fuel_type}>
                <Select
                  value={values.fuel_type}
                  onChange={(v) => setField("fuel_type", v)}
                  options={FUEL_OPTIONS.map((o) => ({
                    value: o,
                    label:
                      o === "petrol"
                        ? "بنزين"
                        : o === "diesel"
                          ? "ديزل"
                          : o === "hybrid"
                            ? "هجين"
                            : "كهرباء",
                  }))}
                />
              </Field>
              <Field label="المحرك" error={errors.engine}>
                <Input
                  placeholder="مثال: 2.5L"
                  value={values.engine}
                  onChange={(e) => setField("engine", e.target.value)}
                />
              </Field>
              <Field label="نظام الدفع" error={errors.drive_type}>
                <Select
                  value={values.drive_type}
                  onChange={(v) => setField("drive_type", v)}
                  options={DRIVE_OPTIONS.map((o) => ({ value: o, label: o.toUpperCase() }))}
                />
              </Field>
              <Field label="الحالة" error={errors.condition}>
                <Select
                  value={values.condition}
                  onChange={(v) =>
                    setField("condition", v as VehicleFormValues["condition"])
                  }
                  options={CONDITION_OPTIONS.map((o) => ({
                    value: o,
                    label:
                      o === "excellent"
                        ? "ممتازة"
                        : o === "good"
                          ? "جيدة"
                          : o === "fair"
                            ? "مقبولة"
                            : "تشليح",
                  }))}
                />
              </Field>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <Field label="الوصف بالعربية" error={errors.description_ar}>
                <Textarea
                  value={values.description_ar}
                  onChange={(e) => setField("description_ar", e.target.value)}
                  rows={5}
                />
              </Field>
              <Field label="الوصف بالإنجليزية (اختياري)" error={errors.description_en}>
                <Textarea
                  dir="ltr"
                  value={values.description_en}
                  onChange={(e) => setField("description_en", e.target.value)}
                  rows={4}
                />
              </Field>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                الحد الأدنى {MIN_VEHICLE_IMAGES} · الأقصى {MAX_VEHICLE_IMAGES} · اسحب لإعادة الترتيب
              </p>
              {errors.images ? (
                <p className="text-sm font-medium text-destructive">{errors.images}</p>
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

          {step === 4 ? (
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
                      <p className="text-sm font-bold">{DOC_LABELS[type] ?? type}</p>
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

      {/* keep payload helper referenced for future title preview */}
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

function Select({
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
