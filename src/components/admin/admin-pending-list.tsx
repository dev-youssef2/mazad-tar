"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClientOptional } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { useAuth } from "@/components/providers/auth-provider";
import { vehicleService } from "@/services/vehicle-service";
import type { VehicleRow } from "@/repositories/vehicle-repository";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AuthMessage } from "@/components/auth/auth-message";
import { VehicleStatusBadge } from "@/components/seller/vehicle-status-badge";
import { ADMIN_PRESENTATION_VEHICLES } from "@/mock/admin-presentation";

export function AdminPendingList() {
  const { user, profile, loading: authLoading, isPresentationAccount } = useAuth();
  const [items, setItems] = useState<VehicleRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (isPresentationAccount) {
      setItems(ADMIN_PRESENTATION_VEHICLES);
      setLoading(false);
      return;
    }
    if (!isSupabaseConfigured() || !user || !profile?.is_admin) {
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
        const list = await vehicleService.adminListPending(client);
        if (!cancelled) setItems(list);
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
  }, [user, profile, authLoading, isPresentationAccount]);

  if (!isSupabaseConfigured() && !isPresentationAccount) {
    return <AuthMessage type="info">تعذر تحميل طلبات المراجعة الآن.</AuthMessage>;
  }
  if (authLoading || loading) {
    return <p className="text-sm text-muted-foreground">جاري التحميل…</p>;
  }
  if (!user) {
    return (
      <AuthMessage type="info">
        <Link href="/login" className="font-bold text-primary underline">
          سجّل الدخول
        </Link>
      </AuthMessage>
    );
  }
  if (!profile?.is_admin && !isPresentationAccount) {
    return <AuthMessage type="error">للمشرفين فقط.</AuthMessage>;
  }
  if (error) return <AuthMessage type="error">{error}</AuthMessage>;

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          لا سيارات قيد المراجعة
        </CardContent>
      </Card>
    );
  }

  return (
    <ul className="space-y-3">
      {items.map((v) => (
        <li key={v.id}>
          <Card>
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-bold">{v.title}</p>
                <p className="text-xs text-muted-foreground">
                  {v.city} · {v.year} · VIN: {v.vin || "—"}
                </p>
                <div className="mt-2">
                  <VehicleStatusBadge status={v.status} />
                </div>
              </div>
              <Button asChild size="sm">
                <Link href={`/admin/vehicles/${v.id}`}>مراجعة</Link>
              </Button>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
