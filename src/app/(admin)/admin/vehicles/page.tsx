import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { AdminPendingList } from "@/components/admin/admin-pending-list";

export default function AdminVehiclesPage() {
  return (
    <Container className="py-8">
      <PageHeader
        title="مراجعة السيارات"
        description="قيد المراجعة فقط — قبول أو رفض"
      />
      <AdminPendingList />
    </Container>
  );
}
