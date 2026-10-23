import Link from "next/link";
import { CircleOff, ShieldCheck } from "lucide-react";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type ModuleUnavailableProps = {
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
};

export function ModuleUnavailable({
  title,
  description,
  actionHref,
  actionLabel,
}: ModuleUnavailableProps) {
  return (
    <Container className="py-8 sm:py-10">
      <PageHeader title={title} description={description} />
      <Card className="border-dashed">
        <CardContent className="flex min-h-64 flex-col items-center justify-center px-5 py-10 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground">
            <CircleOff className="size-6" aria-hidden />
          </span>
          <Badge variant="muted" className="mt-5">غير مفعّلة بعد</Badge>
          <h2 className="mt-4 text-xl font-black">لا توجد بيانات تشغيلية معروضة</h2>
          <p className="mt-2 max-w-xl text-sm leading-7 text-muted-foreground">
            هذه الوحدة لم تُربط بعد بمصدر بيانات حقيقي. لن تعرض المنصة أرقامًا أو سجلات تجريبية بدل البيانات الفعلية.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-emerald-700">
            <ShieldCheck className="size-4" aria-hidden />
            البيانات الوهمية معطلة في QA وProduction
          </p>
          {actionHref && actionLabel ? (
            <Button asChild className="mt-6">
              <Link href={actionHref}>{actionLabel}</Link>
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </Container>
  );
}
