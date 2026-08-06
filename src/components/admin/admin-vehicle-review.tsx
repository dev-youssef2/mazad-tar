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
import { VehicleDetailsPanel } from "@/components/seller/vehicle-details-panel";
import { getAdminPresentationVehicle } from "@/mock/admin-presentation";

const DOC_LABELS: Record<string, string> = {
  registration: "الاستمارة",
  inspection: "الفحص",
  ownership: "الملكية",
  other: "أخرى",
};

export function AdminVehicleReview({ vehicleId }: { vehicleId: string }) {
  const router = useRouter();
  const { user, profile, loading: authLoading, isPresentationAccount } = useAuth();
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
    if (isPresentationAccount) {
      const presentationVehicle = getAdminPresentationVehicle(vehicleId);
      if (!presentationVehicle) {
        setError("السيارة غير موجودة");
        setLoading(false);
        return;
      }
      const imageIds = [
        "photo-1533473359331-0135ef1b58bf",
        "photo-1503376780353-7e6692767b70",
        "photo-1551830820-330a71b99659",
      ];
      setVehicle(presentationVehicle);
      setMedia(imageIds.map((image, index) => ({
        id: `admin-media-${index}`,
        vehicle_id: presentationVehicle.id,
        url: `https://images.unsplash.com/${image}?auto=format&fit=crop&w=1000&q=82`,
        sort_order: index,
        is_cover: index === 0,
        media_type: "image",
        created_at: "2026-08-05T08:30:00.000Z",
      })));
      const presentationDocuments: VehicleDocument[] = [
        ["registration", "استمارة-السيارة.pdf"],
        ["inspection", "تقرير-الفحص.pdf"],
        ["ownership", "إثبات-الملكية.pdf"],
      ].map(([docType, fileName], index) => ({
        id: `admin-document-${index}`,
        vehicle_id: presentationVehicle.id,
        uploaded_by: presentationVehicle.seller_id,
        doc_type: docType as VehicleDocument["doc_type"],
        url: "#documents",
        file_name: fileName,
        created_at: "2026-08-05T08:35:00.000Z",
      }));
      setDocuments(presentationDocuments);
      setDocUrls(Object.fromEntries(presentationDocuments.map((document) => [document.id, "#documents"])));
      setLoading(false);
      return;
    }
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
  }, [vehicleId, user, authLoading, isPresentationAccount]);

  async function review(action: "approve" | "reject") {
    const client = createClientOptional();
    if (!vehicle || (!client && !isPresentationAccount)) return;
    if (action === "reject" && !reason.trim()) {
      setError("اكتب سبب الرفض قبل تسجيل القرار.");
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      if (isPresentationAccount) {
        setVehicle({
          ...vehicle,
          status: action === "approve" ? "approved" : "rejected",
          rejection_reason: action === "reject" ? reason.trim() : null,
        });
        setLogs((current) => [{
          id: `admin-log-${Date.now()}`,
          vehicle_id: vehicle.id,
          admin_id: user?.id ?? "admin",
          action,
          note: action === "reject" ? reason.trim() : "تم التحقق من البيانات والمستندات",
          created_at: new Date().toISOString(),
        }, ...current]);
        setSuccess(action === "approve" ? "تم قبول السيارة وتجهيزها للمرحلة التالية." : "تم رفض الطلب وإرسال الملاحظة للعارض.");
        return;
      }
      const updated = await vehicleService.adminReview(
        client!,
        vehicle.id,
        action,
        reason,
      );
      setVehicle(updated);
      setSuccess(action === "approve" ? "تم القبول" : "تم الرفض");
      const reviewLogs = await adminReviewRepository.listByVehicle(
        client!,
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

  if (!isSupabaseConfigured() && !isPresentationAccount) {
    return <AuthMessage type="info">تعذر تحميل بيانات المراجعة الآن.</AuthMessage>;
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
  if (!profile?.is_admin && !isPresentationAccount) {
    return <AuthMessage type="error">هذه الصفحة للمشرفين فقط.</AuthMessage>;
  }
  if (error && !vehicle) return <AuthMessage type="error">{error}</AuthMessage>;
  if (!vehicle) return null;

  const pending = vehicle.status === "pending_review";

  return (
    <div className="space-y-6">
      {error ? <AuthMessage type="error">{error}</AuthMessage> : null}
      {success ? <AuthMessage type="success">{success}</AuthMessage> : null}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{vehicle.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {vehicle.make} {vehicle.model} · {vehicle.year} · {vehicle.city}
          </p>
        </div>
        <VehicleStatusBadge status={vehicle.status} />
      </div>

      <VehicleDetailsPanel vehicle={vehicle} />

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
