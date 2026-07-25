import Link from "next/link";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { SellerVehicleList } from "@/components/seller/seller-vehicle-list";

type Props = {
  searchParams: Promise<{ status?: string }>;
};

export default async function SellerVehiclesPage({ searchParams }: Props) {
  const sp = await searchParams;
  const status = sp.status || "all";

  return (
    <Container className="py-8">
      <PageHeader
        title="سياراتي"
        description="مسودات · مراجعة · مقبولة · مرفوضة"
        actions={
          <Button asChild>
            <Link href="/dashboard/vehicles/new">أضف سيارة</Link>
          </Button>
        }
      />
      <SellerVehicleList initialFilter={status} />
    </Container>
  );
}
