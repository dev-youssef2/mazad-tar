import type { MarketplaceItem } from "@/domain/marketplace";
import { createClientOptional } from "@/lib/supabase/server";
import { intelligenceService } from "@/services/intelligence-service";
import { VehicleIntelligencePanel } from "@/components/intelligence/vehicle-intelligence-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export async function VehicleIntelligenceSection({ vehicle }: { vehicle: MarketplaceItem }) {
  const client = await createClientOptional();
  const intelligence = client ? await intelligenceService.analyzeVehicle(client, vehicle).catch(() => null) : null;
  return intelligence ? <VehicleIntelligencePanel intelligence={intelligence} vehicle={vehicle} /> : <Card className="border-dashed"><CardHeader><CardTitle>معلومات تساعدك قبل المزايدة</CardTitle></CardHeader><CardContent><p className="text-sm leading-7 text-muted-foreground">تعذر تجهيز ملخص حالة السيارة الآن. راجع معلومات الفحص والمستندات المنشورة، ثم حدّث الصفحة لاحقًا.</p></CardContent></Card>;
}
