"use client";

import type { VehicleRow } from "@/repositories/vehicle-repository";
import { featureLabels, vehicleLabel } from "@/lib/vehicle-labels";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function Info({
  label,
  value,
}: {
  label: string;
  value?: string | number | boolean | null;
}) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium">{vehicleLabel(value as string | number | boolean | null)}</p>
    </div>
  );
}

function formatOdometer(v: VehicleRow) {
  const unit = v.odometer_unit === "miles" ? "ميل" : "كم";
  const raw =
    v.odometer_value != null && v.odometer_value > 0
      ? v.odometer_value
      : v.mileage_km;
  if (raw == null) return "—";
  return `${Number(raw).toLocaleString("ar-SA")} ${unit}`;
}

function formatEngine(v: VehicleRow) {
  if (v.engine_size != null) {
    const parts = [`${v.engine_size}${v.engine_size_unit || "L"}`];
    if (v.engine_power_hp != null) parts.push(`${v.engine_power_hp} HP`);
    if (v.cylinders != null) parts.push(`${v.cylinders} سلندر`);
    return parts.join(" · ");
  }
  return v.engine || "—";
}

export function VehicleDetailsPanel({ vehicle }: { vehicle: VehicleRow }) {
  const features = featureLabels(vehicle.features);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">البيانات الأساسية</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <Info label="الماركة" value={vehicle.make} />
          <Info label="الموديل" value={vehicle.model} />
          <Info label="السنة" value={vehicle.year} />
          <Info label="الفئة" value={vehicle.trim} />
          <Info label="نوع الهيكل" value={vehicle.body_type} />
          <Info
            label="اللون الخارجي"
            value={vehicle.exterior_color || vehicle.color}
          />
          <Info label="اللون الداخلي" value={vehicle.interior_color} />
          <Info label="VIN" value={vehicle.vin} />
          <Info label="اللوحة" value={vehicle.plate_number || "—"} />
          <Info label="المدينة" value={vehicle.city} />
          <Info label="الممشى" value={formatOdometer(vehicle)} />
          <Info label="حالة الاستيراد" value={vehicle.import_status} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">المواصفات الفنية</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <Info label="الوقود" value={vehicle.fuel_type} />
          <Info label="ناقل الحركة" value={vehicle.transmission} />
          <Info label="نظام الدفع" value={vehicle.drive_type} />
          <Info label="المحرك" value={formatEngine(vehicle)} />
          <Info label="عدد الأبواب" value={vehicle.doors} />
          <Info label="عدد المقاعد" value={vehicle.seats} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">حالة المركبة</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <Info label="الحالة العامة" value={vehicle.condition} />
          <Info label="المواصفات الإقليمية" value={vehicle.regional_specs} />
          <Info label="عدد المفاتيح" value={vehicle.keys_count} />
          <Info label="عدد الملاك" value={vehicle.owners_count} />
          <Info label="سجل الصيانة" value={vehicle.service_history} />
          <Info label="سجل الحوادث" value={vehicle.accident_history} />
          <Info label="حالة الدهان" value={vehicle.paint_status} />
          <Info label="حالة الهيكل" value={vehicle.chassis_status} />
          <Info label="حالة المحرك" value={vehicle.engine_status} />
          <Info label="حالة القير" value={vehicle.gearbox_status} />
          <Info label="الضمان" value={vehicle.has_warranty} />
          {vehicle.has_warranty ? (
            <Info label="تفاصيل الضمان" value={vehicle.warranty_details} />
          ) : null}
          <Info
            label="انتهاء الاستمارة"
            value={
              vehicle.registration_expiry
                ? String(vehicle.registration_expiry).slice(0, 10)
                : "—"
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">المزايا والخيارات</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {features.length === 0 ? (
            <p className="text-muted-foreground">لا مزايا محددة</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {features.map((f) => (
                <li
                  key={f}
                  className="rounded-full border bg-muted/50 px-3 py-1 text-xs font-medium"
                >
                  {f}
                </li>
              ))}
            </ul>
          )}
          <div>
            <p className="text-xs text-muted-foreground">الوصف</p>
            <p className="mt-1 whitespace-pre-wrap">
              {vehicle.description_ar || vehicle.description || "—"}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
