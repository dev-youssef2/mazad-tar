import Link from "next/link";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";

export default function AdminHomePage() {
  return (
    <Container className="py-8">
      <PageHeader title="لوحة الإدارة" description="مراجعة داخلية بسيطة" />
      <Link href="/admin/vehicles">
        <Card className="max-w-md transition-colors hover:border-primary/30">
          <CardContent className="p-5">
            <p className="font-extrabold">مراجعة السيارات</p>
            <p className="mt-1 text-sm text-muted-foreground">
              قبول أو رفض الطلبات المعلّقة
            </p>
          </CardContent>
        </Card>
      </Link>
    </Container>
  );
}
