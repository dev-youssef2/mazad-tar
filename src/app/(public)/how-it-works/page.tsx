import Link from "next/link";
import {
  ArrowLeft,
  CarFront,
  CircleCheck,
  Gavel,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";

export const metadata = { title: "كيف يعمل مزاد طار" };

export default function HowItWorksPage() {
  const steps = [
    {
      icon: Search,
      title: "اختر السيارة",
      text: "ابحث حسب الماركة والموديل والمدينة، ثم قارن الخيارات التي تناسبك.",
    },
    {
      icon: ShieldCheck,
      title: "راجع المعلومات",
      text: "راجع الممشى والفحص والمستندات وما تم التحقق منه قبل المزايدة.",
    },
    {
      icon: CircleCheck,
      title: "سجّل في المزاد",
      text: "سجّل دخولك وأكمل متطلبات المشاركة والعربون الظاهرة للمزاد.",
    },
    {
      icon: Gavel,
      title: "قدّم مزايدتك بوضوح",
      text: "تابع المزايدة الحالية والحد الأدنى للمزايدة التالية والوقت المتبقي من داخل القاعة.",
    },
    {
      icon: CarFront,
      title: "تابع النتيجة",
      text: "بعد إغلاق المزاد تظهر حالته والخطوة التالية حسب اعتماد البيع وإجراءات المنصة.",
    },
  ];
  return (
    <Container className="py-10 sm:py-14">
      <PageHeader
        title="كيف يعمل مزاد طار؟"
        description="رحلة واضحة من اختيار السيارة إلى معرفة نتيجة المزاد."
      />
      <ol className="grid gap-3 lg:grid-cols-5">
        {steps.map(({ icon: Icon, title, text }, index) => (
          <li key={title} className="rounded-2xl border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </span>
              <span className="text-sm font-black text-muted-foreground">
                {index + 1}
              </span>
            </div>
            <h2 className="mt-4 font-black">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {text}
            </p>
          </li>
        ))}
      </ol>
      <div className="mt-8 flex flex-col gap-3 rounded-2xl bg-primary p-6 text-primary-foreground sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-black">جاهز تشوف المزادات؟</h2>
          <p className="mt-1 text-sm text-primary-foreground/75">
            المزايدة والوقت ومعلومات السيارة أمامك.
          </p>
        </div>
        <Button asChild variant="accent">
          <Link href="/auctions">
            شوف المزادات <ArrowLeft />
          </Link>
        </Button>
      </div>
    </Container>
  );
}
