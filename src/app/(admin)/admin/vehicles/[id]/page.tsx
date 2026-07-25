import Link from "next/link";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { AdminVehicleReview } from "@/components/admin/admin-vehicle-review";

type Props = { params: Promise<{ id: string }> };

export default async function AdminVehicleReviewPage({ params }: Props) {
  const { id } = await params;
  return (
    <Container className="py-8">
      <PageHeader
        title="مراجعة سيارة"
        actions={
          <Link
            href="/admin/vehicles"
            className="text-sm font-bold text-primary hover:underline"
          >
            العودة للقائمة
          </Link>
        }
      />
      <AdminVehicleReview vehicleId={id} />
    </Container>
  );
}
