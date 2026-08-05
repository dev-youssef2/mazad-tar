import { CarFront, Gavel, ShieldCheck } from "lucide-react";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "من نحن" };

export default function AboutPage() {
  const principles = [
    {
      icon: CarFront,
      title: "السيارة أولًا",
      text: "نجمع معلومات السيارة والمزايدة والفحص في مسار واحد يساعد المشتري على اتخاذ قرار أوضح.",
    },
    {
      icon: Gavel,
      title: "مزاد واضح",
      text: "نعرض حالة المزاد والوقت المتبقي والمزايدة الحالية دون إخفاء المعلومات المهمة.",
    },
    {
      icon: ShieldCheck,
      title: "الثقة قبل البيع",
      text: "نفرّق بين المعلومات المنشورة والمعلومات غير المتاحة، ولا نعرض توثيقًا بلا دليل.",
    },
  ];
  return (
    <Container className="py-10 sm:py-14">
      <PageHeader
        title="عن مزاد طار"
        description="منصة سعودية تجمع عرض السيارات والمزايدة عليها في تجربة واضحة من أول نظرة حتى إغلاق المزاد."
      />
      <div className="grid gap-4 md:grid-cols-3">
        {principles.map(({ icon: Icon, title, text }) => (
          <Card key={title}>
            <CardContent className="p-6">
              <Icon className="h-7 w-7 text-primary" />
              <h2 className="mt-4 text-lg font-black">{title}</h2>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                {text}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="mt-6 rounded-2xl border bg-muted/30 p-6">
        <h2 className="text-xl font-black">دور المنصة</h2>
        <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground">
          مزاد طار ينظم رحلة عرض السيارة والمزاد ويوضح المعلومات المنشورة لكل
          طرف. حالة السيارة ومسؤوليات الأطراف تُعرض حسب البيانات المتاحة وشروط
          الاستخدام، ويظل على المشتري مراجعة الفحص والمستندات قبل اتخاذ قرار
          المزايدة.
        </p>
      </div>
    </Container>
  );
}
