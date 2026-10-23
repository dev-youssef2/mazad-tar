import Link from "next/link";
import { Car, CircleOff, ShieldCheck } from "lucide-react";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ModuleUnavailable } from "@/components/system/module-unavailable";

const pendingModules = ["المزادات", "المستخدمون", "المحافظ", "الإعدادات"];

export function AdminOverview() {
  return (
    <Container className="py-8">
      <PageHeader
        title="لوحة الإدارة"
        description="الوحدات المرتبطة حاليًا ببيانات Supabase الفعلية فقط"
      />
      <div className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2">
                <Car className="size-5 text-primary" /> مراجعة السيارات
              </CardTitle>
              <Badge variant="success">بيانات حقيقية</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-7 text-muted-foreground">
              راجع طلبات السيارات المرسلة من البائعين واتخذ قرار القبول أو الرفض من السجلات الفعلية.
            </p>
            <Button asChild className="mt-5">
              <Link href="/admin/vehicles">فتح طلبات المراجعة</Link>
            </Button>
          </CardContent>
        </Card>
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-emerald-700" /> نزاهة البيانات
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-7 text-muted-foreground">
              لا تعرض لوحة الإدارة إحصاءات أو أسماء أو معاملات تجريبية. الوحدات غير المربوطة تظهر بوضوح كغير مفعّلة.
            </p>
          </CardContent>
        </Card>
      </div>
      <section className="mt-6" aria-labelledby="pending-admin-modules">
        <h2 id="pending-admin-modules" className="text-lg font-black">وحدات غير مفعّلة بعد</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {pendingModules.map((label) => (
            <Card key={label} className="border-dashed">
              <CardContent className="flex items-center gap-3 p-4">
                <span className="grid size-10 place-items-center rounded-xl bg-muted text-muted-foreground">
                  <CircleOff className="size-4" />
                </span>
                <div>
                  <p className="font-bold">{label}</p>
                  <p className="text-xs text-muted-foreground">لا توجد بيانات معروضة</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </Container>
  );
}

export function AdminAuctions() {
  return <ModuleUnavailable title="إدارة المزادات" description="متابعة المزادات الفعلية بعد تفعيل وحدة الإدارة" actionHref="/admin/vehicles" actionLabel="مراجعة السيارات" />;
}

export function AdminUsers() {
  return <ModuleUnavailable title="إدارة المستخدمين" description="إدارة الحسابات الفعلية بعد تفعيل وحدة المستخدمين" actionHref="/admin/vehicles" actionLabel="مراجعة السيارات" />;
}

export function AdminWallet() {
  return <ModuleUnavailable title="إدارة المحافظ" description="إدارة الأرصدة والمعاملات بعد تفعيل الوحدة المالية" actionHref="/admin/vehicles" actionLabel="مراجعة السيارات" />;
}

export function AdminSettings() {
  return <ModuleUnavailable title="إعدادات المنصة" description="تعديل الإعدادات بعد ربطها بمصدر البيانات والصلاحيات الفعلية" actionHref="/admin/vehicles" actionLabel="مراجعة السيارات" />;
}
