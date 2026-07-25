import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { VehicleWizard } from "@/components/seller/vehicle-wizard";

type Props = { params: Promise<{ id: string }> };

export default async function EditVehiclePage({ params }: Props) {
  const { id } = await params;
  return (
    <Container className="py-8">
      <PageHeader title="تعديل سيارة" description="مسودة أو مرفوضة فقط" />
      <VehicleWizard vehicleId={id} />
    </Container>
  );
}
