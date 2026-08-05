"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClientOptional } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { useAuth } from "@/components/providers/auth-provider";
import { vehicleService } from "@/services/vehicle-service";
import type { VehicleRow } from "@/repositories/vehicle-repository";
import type { VehicleStatus } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { VehicleStatusBadge } from "@/components/seller/vehicle-status-badge";
import { AuthMessage } from "@/components/auth/auth-message";
import { cn } from "@/lib/utils";

const FILTERS: Array<{ key: "all" | VehicleStatus; label: string }> = [
  { key: "all", label: "الكل" },
  { key: "draft", label: "مسودات" },
  { key: "pending_review", label: "قيد المراجعة" },
  { key: "approved", label: "مقبولة" },
  { key: "rejected", label: "مرفوضة" },
];

export function SellerVehicleList({
  initialFilter = "all",
}: {
  initialFilter?: string;
}) {
  const { user, loading: authLoading, isPresentationAccount } = useAuth();
  const [filter, setFilter] = useState(initialFilter);
  const [items, setItems] = useState<VehicleRow[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  useEffect(() => {
    if (authLoading) return;
    if (isPresentationAccount) {
      const stored = window.localStorage.getItem("mazadtar:submitted-vehicle");
      const submitted = stored
        ? (JSON.parse(stored) as { id: string; title: string; city: string; year: string; status: VehicleStatus })
        : null;
      const presentationItems = [
        { id: "car-camry", title: "تويوتا كامري 2025", city: "الرياض", year: 2025, mileage_km: 12500, status: "approved" },
        { id: "car-landcruiser", title: "تويوتا لاندكروزر 2022", city: "الدمام", year: 2022, mileage_km: 48000, status: "approved" },
        { id: "car-hilux", title: "تويوتا هايلكس 2021", city: "جدة", year: 2021, mileage_km: 71500, status: "pending_review" },
        ...(submitted ? [{ ...submitted, year: Number(submitted.year), mileage_km: 0 }] : []),
      ] as VehicleRow[];
      setItems(presentationItems);
      setCounts({
        all: presentationItems.length,
        draft: 0,
        pending_review: presentationItems.filter((item) => item.status === "pending_review").length,
        approved: presentationItems.filter((item) => item.status === "approved").length,
        rejected: 0,
      });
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
        const [list, c] = await Promise.all([
          vehicleService.getSellerVehicles(client, user.id),
          vehicleService.getSellerCounts(client, user.id),
        ]);
        if (cancelled) return;
        setItems(list);
        setCounts(c);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "تعذر التحميل");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, authLoading, isPresentationAccount]);

  if (!isSupabaseConfigured() && !isPresentationAccount) {
    return <AuthMessage type="info">تعذر عرض سياراتك الآن. حاول مرة ثانية بعد قليل.</AuthMessage>;
  }
  if (authLoading || loading) {
    return <p className="text-sm text-muted-foreground">جاري التحميل…</p>;
  }
  if (!user) {
    return (
      <AuthMessage type="info">
        سجّل الدخول لعرض سياراتك.{" "}
        <Link href="/login" className="font-bold text-primary underline">
          دخول
        </Link>
      </AuthMessage>
    );
  }
  if (error) return <AuthMessage type="error">{error}</AuthMessage>;

  const filtered =
    filter === "all"
      ? items
      : items.filter((v) => v.status === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-bold",
              filter === f.key
                ? "border-primary bg-primary text-primary-foreground"
                : "hover:bg-secondary",
            )}
          >
            {f.label}
            {typeof counts[f.key] === "number" ? ` (${counts[f.key]})` : ""}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            لا توجد سيارات هنا.{" "}
            <Link
              href="/dashboard/vehicles/new"
              className="font-bold text-primary underline"
            >
              أضف سيارة
            </Link>
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-3">
          {filtered.map((v) => (
            <li key={v.id}>
              <Card>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-bold">{v.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {v.city} · {v.year} · {v.mileage_km?.toLocaleString("ar-SA")} كم
                    </p>
                    {v.status === "rejected" && v.rejection_reason ? (
                      <p className="mt-1 text-xs text-destructive">
                        سبب الرفض: {v.rejection_reason}
                      </p>
                    ) : null}
                    <div className="mt-2">
                      <VehicleStatusBadge status={v.status} />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {["draft", "rejected"].includes(v.status) ? (
                      <Button asChild size="sm">
                        <Link href={`/dashboard/vehicles/${v.id}/edit`}>
                          تعديل
                        </Link>
                      </Button>
                    ) : (
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/dashboard/vehicles/${v.id}`}>عرض</Link>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
