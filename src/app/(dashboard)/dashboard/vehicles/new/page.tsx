import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { VehicleWizard } from "@/components/seller/vehicle-wizard";

export default function NewVehiclePage() {
  return (
    <Container className="py-8">
      <PageHeader title="أضف سيارة" description="احفظ مسودة أو أرسل للمراجعة" />
      <VehicleWizard />
    </Container>
  );
}
