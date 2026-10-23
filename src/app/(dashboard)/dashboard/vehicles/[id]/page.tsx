"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { VehicleStatusBadge } from "@/components/seller/vehicle-status-badge";
import { VehicleDetailsPanel } from "@/components/seller/vehicle-details-panel";
import { createClientOptional } from "@/lib/supabase/client";
import { vehicleService } from "@/services/vehicle-service";
import type { VehicleRow } from "@/repositories/vehicle-repository";
import type { VehicleMedia } from "@/repositories/vehicle-media-repository";
import { useAuth } from "@/components/providers/auth-provider";

export default function SellerVehicleViewPage() {
  const params = useParams();
  const id = String(params.id ?? "");
  const { user } = useAuth();
  const [vehicle, setVehicle] = useState<VehicleRow | null>(null);
  const [media, setMedia] = useState<VehicleMedia[]>([]);

  useEffect(() => {
    const client = createClientOptional();
    if (!client || !id) return;
    void vehicleService.getVehicleBundle(client, id).then((b) => {
      if (b) {
        setVehicle(b.vehicle);
        setMedia(b.media);
      }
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
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-center gap-3 p-5">
              <VehicleStatusBadge status={vehicle.status} />
              {vehicle.rejection_reason ? (
                <p className="text-sm text-destructive">
                  سبب الرفض: {vehicle.rejection_reason}
                </p>
              ) : null}
            </CardContent>
          </Card>

          <VehicleDetailsPanel vehicle={vehicle} />

          {media.length > 0 ? (
            <Card>
              <CardContent className="p-5">
                <p className="mb-3 text-sm font-bold">الصور والفيديو</p>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {media.map((m) => (
                    <li
                      key={m.id}
                      className="overflow-hidden rounded-xl border"
                    >
                      {m.media_type === "video" ? (
                        <video src={m.url} className="aspect-video w-full bg-black object-contain" controls playsInline preload="metadata" />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.url}
                          alt=""
                          className="aspect-[4/3] w-full object-cover"
                        />
                      )}
                      <p className="p-2 text-center text-xs font-bold">
                        {m.media_type === "video" ? "فيديو السيارة" : m.media_category === "interior" ? "صورة داخلية" : m.media_category === "engine" ? "صورة المحرك" : "صورة خارجية"}
                        {m.is_cover ? " · الغلاف" : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">جاري التحميل…</p>
      )}
    </Container>
  );
}
