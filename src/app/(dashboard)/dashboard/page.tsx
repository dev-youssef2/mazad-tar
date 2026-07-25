import Link from "next/link";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function SellerDashboardPage() {
  return (
    <Container className="py-8">
      <PageHeader
        title="لوحة المورد"
        description="إدارة سياراتك ومسوداتك"
        actions={
          <Button asChild>
            <Link href="/dashboard/vehicles/new">أضف سيارة</Link>
          </Button>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <DashLink href="/dashboard/vehicles" title="سياراتي" sub="كل الحالات" />
        <DashLink
          href="/dashboard/vehicles?status=draft"
          title="مسودات"
          sub="غير مُرسلة"
        />
        <DashLink
          href="/dashboard/vehicles?status=pending_review"
          title="قيد المراجعة"
          sub="بانتظار الإدارة"
        />
        <DashLink
          href="/dashboard/vehicles?status=approved"
          title="مقبولة"
          sub="جاهزة لاحقًا للمزاد"
        />
        <DashLink
          href="/dashboard/vehicles?status=rejected"
          title="مرفوضة"
          sub="راجع السبب وعدّل"
        />
        <DashLink href="/dashboard/vehicles/new" title="أضف سيارة" sub="نموذج جديد" />
      </div>
    </Container>
  );
}

function DashLink({
  href,
  title,
  sub,
}: {
  href: string;
  title: string;
  sub: string;
}) {
  return (
    <Link href={href}>
      <Card className="h-full transition-colors hover:border-primary/30">
        <CardContent className="p-5">
          <p className="font-extrabold">{title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{sub}</p>
        </CardContent>
      </Card>
    </Link>
  );
}
