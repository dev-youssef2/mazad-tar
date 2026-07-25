"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClientOptional } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { useAuth } from "@/components/providers/auth-provider";
import { vehicleService } from "@/services/vehicle-service";
import { adminReviewRepository } from "@/repositories/admin-review-repository";
import type { VehicleRow } from "@/repositories/vehicle-repository";
import type { VehicleMedia } from "@/repositories/vehicle-media-repository";
import type { VehicleDocument } from "@/repositories/vehicle-document-repository";
import type { AdminReviewLog } from "@/repositories/admin-review-repository";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AuthMessage } from "@/components/auth/auth-message";
import { VehicleStatusBadge } from "@/components/seller/vehicle-status-badge";

const DOC_LABELS: Record<string, string> = {
  registration: "الاستمارة",
  inspection: "الفحص",
  ownership: "الملكية",
  other: "أخرى",
};

export function AdminVehicleReview({ vehicleId }: { vehicleId: string }) {
  const router = useRouter();
  const { user, profile, loading: authLoading } = useAuth();
  const [vehicle, setVehicle] = useState<VehicleRow | null>(null);
  const [media, setMedia] = useState<VehicleMedia[]>([]);
  const [documents, setDocuments] = useState<VehicleDocument[]>([]);
  const [logs, setLogs] = useState<AdminReviewLog[]>([]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [docUrls, setDocUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    if (authLoading) return;
    if (!isSupabaseConfigured() || !user) {
      setLoading(false);
      return;
    }
    const client = createClientOptional();
    if (!client) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const bundle = await vehicleService.getVehicleBundle(client, vehicleId);
        if (cancelled || !bundle) {
          setError("السيارة غير موجودة");
          return;
        }
        setVehicle(bundle.vehicle);
        setMedia(bundle.media);
        setDocuments(bundle.documents);
        const reviewLogs = await adminReviewRepository.listByVehicle(
          client,
          vehicleId,
        );
        if (!cancelled) setLogs(reviewLogs);

        const urls: Record<string, string> = {};
        for (const d of bundle.documents) {
          try {
            urls[d.id] = await vehicleService.getDocumentSignedUrl(
              client,
              d.url,
            );
          } catch {
            urls[d.id] = "";
          }
        }
        if (!cancelled) setDocUrls(urls);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "خطأ");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [vehicleId, user, authLoading]);

  async function review(action: "approve" | "reject") {
    const client = createClientOptional();
    if (!client || !vehicle) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = await vehicleService.adminReview(
        client,
        vehicle.id,
        action,
        reason,
      );
      setVehicle(updated);
      setSuccess(action === "approve" ? "تم القبول" : "تم الرفض");
      const reviewLogs = await adminReviewRepository.listByVehicle(
        client,
        vehicle.id,
      );
      setLogs(reviewLogs);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "فشلت العملية");
    } finally {
      setBusy(false);
    }
  }

  if (!isSupabaseConfigured()) {
    return <AuthMessage type="info">Supabase غير مُعدّ.</AuthMessage>;
  }
  if (authLoading || loading) {
    return <p className="text-sm text-muted-foreground">جاري التحميل…</p>;
  }
  if (!user) {
    return (
      <AuthMessage type="info">
        سجّل الدخول.{" "}
        <Link href="/login" className="font-bold text-primary underline">
          دخول
        </Link>
      </AuthMessage>
    );
  }
  if (!profile?.is_admin) {
    return <AuthMessage type="error">هذه الصفحة للمشرفين فقط.</AuthMessage>;
  }
  if (error && !vehicle) return <AuthMessage type="error">{error}</AuthMessage>;
  if (!vehicle) return null;

  const pending = vehicle.status === "pending_review";

  return (
    <div className="space-y-6">
      {error ? <AuthMessage type="error">{error}</AuthMessage> : null}
      {success ? <AuthMessage type="success">{success}</AuthMessage> : null}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>{vehicle.title}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {vehicle.make} {vehicle.model} · {vehicle.year} · {vehicle.city}
            </p>
          </div>
          <VehicleStatusBadge status={vehicle.status} />
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
          <Info label="VIN" value={vehicle.vin} />
          <Info label="اللوحة" value={vehicle.plate_number || "—"} />
          <Info label="الفئة" value={vehicle.trim} />
          <Info label="اللون" value={vehicle.color} />
          <Info label="الممشى" value={`${vehicle.mileage_km} كم`} />
          <Info label="ناقل الحركة" value={vehicle.transmission} />
          <Info label="الوقود" value={vehicle.fuel_type} />
          <Info label="المحرك" value={vehicle.engine} />
          <Info label="الدفع" value={vehicle.drive_type} />
          <Info label="الحالة" value={vehicle.condition} />
          <div className="sm:col-span-2">
            <p className="text-xs text-muted-foreground">الوصف</p>
            <p className="mt-1 whitespace-pre-wrap">
              {vehicle.description_ar || vehicle.description}
            </p>
          </div>
          {vehicle.description_en ? (
            <div className="sm:col-span-2" dir="ltr">
              <p className="text-xs text-muted-foreground">Description (EN)</p>
              <p className="mt-1 whitespace-pre-wrap">{vehicle.description_en}</p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">الصور</CardTitle>
        </CardHeader>
        <CardContent>
          {media.length === 0 ? (
            <p className="text-sm text-muted-foreground">لا صور</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {media.map((m) => (
                <li key={m.id} className="overflow-hidden rounded-xl border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.url} alt="" className="aspect-[4/3] w-full object-cover" />
                  {m.is_cover ? (
                    <p className="p-1 text-center text-xs font-bold">غلاف</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">المستندات</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {documents.length === 0 ? (
            <p className="text-sm text-muted-foreground">لا مستندات</p>
          ) : (
            documents.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
              >
                <span>
                  {DOC_LABELS[d.doc_type] ?? d.doc_type} — {d.file_name}
                </span>
                {docUrls[d.id] ? (
                  <a
                    href={docUrls[d.id]}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-primary underline"
                  >
                    فتح
                  </a>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {pending ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">قرار المراجعة</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>سبب الرفض (إلزامي عند الرفض)</Label>
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="اكتب سبب الرفض…"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={busy}
                onClick={() => void review("approve")}
              >
                قبول
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={busy}
                onClick={() => void review("reject")}
              >
                رفض
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">سجل المراجعة</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {logs.length === 0 ? (
            <p className="text-muted-foreground">لا سجلات بعد</p>
          ) : (
            logs.map((log) => (
              <div key={log.id} className="rounded-lg border px-3 py-2">
                <p className="font-bold">
                  {log.action === "approve" ? "قبول" : log.action === "reject" ? "رفض" : log.action}
                </p>
                {log.note ? <p className="text-muted-foreground">{log.note}</p> : null}
                <p className="mt-1 text-xs text-muted-foreground">
                  {new Date(log.created_at).toLocaleString("ar-SA")} · admin:{" "}
                  {log.admin_id.slice(0, 8)}…
                </p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium">{value || "—"}</p>
    </div>
  );
}
