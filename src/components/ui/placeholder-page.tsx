import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock3, Construction, ShieldCheck } from "lucide-react";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function PlaceholderPage(props: {
  title: string;
  description?: string;
  mockLabel: string;
  comingSoonLabel: string;
  children?: React.ReactNode;
}) {
  const { title, description, comingSoonLabel, children } = props;
  return (
    <Container className="py-8 sm:py-12">
      <PageHeader title={title} description={description !== comingSoonLabel ? description : undefined} />
      {children ?? <section className="relative overflow-hidden rounded-2xl border border-primary/15 bg-card shadow-card" aria-labelledby="coming-soon-title">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-primary via-emerald-400 to-accent" aria-hidden />
        <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-[1fr_.75fr] lg:items-center lg:p-12">
          <div>
            <Badge variant="softUpcoming" className="px-3 py-1"><Clock3 className="size-3.5" /> قريبًا</Badge>
            <span className="mt-6 grid size-16 place-items-center rounded-2xl bg-primary/10 text-primary shadow-sm"><Construction className="size-8" /></span>
            <h2 id="coming-soon-title" className="mt-5 text-2xl font-black sm:text-3xl">نعمل حاليًا على إطلاق هذه الميزة</h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">نجهّز تجربة متكاملة وآمنة تليق بمستخدمي مزاد طار. ستتوفر هذه الصفحة ضمن التحديثات القادمة.</p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Button asChild><Link href="/auctions">تصفح المزادات <ArrowLeft /></Link></Button>
              <Button asChild variant="outline"><Link href="/">العودة للرئيسية</Link></Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {["تجربة واضحة وسهلة", "حماية وموثوقية أعلى", "متوافقة مع جميع الأجهزة"].map((item, index) => <div key={item} className="flex items-center gap-3 rounded-2xl border border-border/70 bg-muted/30 p-4"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-card text-primary shadow-sm">{index === 1 ? <ShieldCheck className="size-5" /> : <CheckCircle2 className="size-5" />}</span><strong className="text-sm">{item}</strong></div>)}
          </div>
        </div>
      </section>}
    </Container>
  );
}
