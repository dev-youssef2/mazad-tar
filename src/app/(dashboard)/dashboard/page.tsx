import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Car,
  CheckCircle2,
  Clock3,
  FilePenLine,
  Plus,
  TrendingUp,
} from "lucide-react";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const stats = [
  { icon: Car, value: "6", label: "كل السيارات", note: "في جميع الحالات" },
  { icon: Clock3, value: "2", label: "تحت المراجعة", note: "نتابعها معك" },
  { icon: CheckCircle2, value: "3", label: "مقبولة", note: "جاهزة للمزاد" },
  { icon: TrendingUp, value: "1", label: "مزاد مباشر", note: "المزاد مفتوح" },
];

const quickActions = [
  { href: "/dashboard/vehicles/new", label: "أضف سيارة للمزاد", icon: Plus },
  { href: "/dashboard/vehicles", label: "سياراتي", icon: Car },
  { href: "/dashboard/vehicles?status=draft", label: "المسودات", icon: FilePenLine },
  { href: "/dashboard/vehicles?status=approved", label: "المزادات المباشرة", icon: TrendingUp },
  { href: "/notifications", label: "الإشعارات", icon: Bell },
];

export default function SellerDashboardPage() {
  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        title="مرحبًا أبو سلطان"
        description="تابع سياراتك، وراجع حالة كل إعلان من مكان واحد."
        actions={
          <Button asChild>
            <Link href="/dashboard/vehicles/new">
              <Plus /> أضف سيارة للمزاد
            </Link>
          </Button>
        }
      />
      <section className="mb-6" aria-labelledby="quick-actions-title">
        <h2 id="quick-actions-title" className="mb-3 text-sm font-black">إجراءات سريعة</h2>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {quickActions.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className="flex min-h-12 shrink-0 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-bold shadow-sm transition hover:-translate-y-0.5 hover:border-primary/30 hover:text-primary"><Icon className="h-4 w-4" />{label}</Link>)}
        </div>
      </section>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ icon: Icon, ...item }) => (
          <Card
            key={item.label}
            className="shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover"
          >
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-3xl font-black">{item.value}</span>
              </div>
              <p className="mt-5 font-black">{item.label}</p>
              <p className="mt-1 text-xs text-muted-foreground">{item.note}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.35fr_.65fr]">
        <Card className="shadow-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-black">آخر السيارات</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  تابع آخر تحديثات سياراتك
                </p>
              </div>
              <Button asChild variant="ghost">
                <Link href="/dashboard/vehicles">
                  شوف الكل <ArrowLeft />
                </Link>
              </Button>
            </div>
            <div className="mt-5 divide-y">
              {[
                ["تويوتا كامري 2025", "مزاد مباشر", "الرياض"],
                ["تويوتا لاندكروزر 2022", "مقبولة", "الدمام"],
                ["تويوتا هايلكس 2021", "تحت المراجعة", "جدة"],
              ].map(([name, status, city]) => (
                <Link
                  key={name}
                  href="/dashboard/vehicles"
                  className="flex min-h-16 items-center gap-3 py-3 hover:text-primary"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-muted">
                    <Car className="h-4 w-4" />
                  </span>
                  <span className="flex-1">
                    <span className="block font-bold">{name}</span>
                    <span className="text-xs text-muted-foreground">
                      {city}
                    </span>
                  </span>
                  <span className="text-xs font-bold text-primary">
                    {status}
                  </span>
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card className="surface-brand border-0 text-white shadow-lg">
          <CardContent className="flex h-full flex-col justify-between p-6">
            <div>
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-white/10">
                <FilePenLine />
              </span>
              <h2 className="mt-5 text-xl font-black">عندك سيارة للبيع؟</h2>
              <p className="mt-2 text-sm leading-6 text-white/70">
                أدخل بيانات السيارة وارفع صورها، وتابع حالة المراجعة من هنا.
              </p>
            </div>
            <Button asChild variant="accent" className="mt-6">
              <Link href="/dashboard/vehicles/new">ابدأ إضافة السيارة</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
      <Card className="mt-6 shadow-card"><CardContent className="p-6"><h2 className="text-lg font-black">النشاط الأخير</h2><div className="mt-4 grid gap-3 sm:grid-cols-3">{[["تم قبول تويوتا لاندكروزر","اليوم، 10:30 ص"],["بدأ مزاد تويوتا كامري","أمس، 8:00 م"],["تم حفظ مسودة تويوتا هايلكس","قبل يومين"]].map(([title,time])=><div key={title} className="rounded-xl bg-muted/55 p-4"><p className="text-sm font-bold">{title}</p><p className="mt-1 text-xs text-muted-foreground">{time}</p></div>)}</div></CardContent></Card>
    </Container>
  );
}
