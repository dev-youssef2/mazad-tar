"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { VehicleStatusBadge } from "@/components/seller/vehicle-status-badge";
import { createClientOptional } from "@/lib/supabase/client";
import { vehicleService } from "@/services/vehicle-service";
import type { VehicleRow } from "@/repositories/vehicle-repository";
import { useAuth } from "@/components/providers/auth-provider";

export default function SellerVehicleViewPage() {
  const params = useParams();
  const id = String(params.id ?? "");
  const { user } = useAuth();
  const [vehicle, setVehicle] = useState<VehicleRow | null>(null);

  useEffect(() => {
    const client = createClientOptional();
    if (!client || !id) return;
    void vehicleService.getVehicleBundle(client, id).then((b) => {
      if (b) setVehicle(b.vehicle);
    });
  }, [id]);

  return (
    <Container className="py-8">
      <PageHeader
        title={vehicle?.title || "تفاصيل السيارة"}
        actions={
          vehicle &&
          user &&
          vehicle.seller_id === user.id &&
          ["draft", "rejected"].includes(vehicle.status) ? (
            <Button asChild>
              <Link href={`/dashboard/vehicles/${id}/edit`}>تعديل</Link>
            </Button>
          ) : null
        }
      />
      {vehicle ? (
        <Card>
          <CardContent className="space-y-3 p-5">
            <VehicleStatusBadge status={vehicle.status} />
            <p className="text-sm text-muted-foreground">
              {vehicle.city} · {vehicle.year} · VIN: {vehicle.vin || "—"}
            </p>
            {vehicle.rejection_reason ? (
              <p className="text-sm text-destructive">
                سبب الرفض: {vehicle.rejection_reason}
              </p>
            ) : null}
            <p className="whitespace-pre-wrap text-sm">
              {vehicle.description_ar || vehicle.description}
            </p>
          </CardContent>
        </Card>
      ) : (
        <p className="text-sm text-muted-foreground">جاري التحميل…</p>
      )}
    </Container>
  );
}
