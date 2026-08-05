import { getServerI18n } from "@/i18n/server";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { RegisterForm } from "@/components/auth/register-form";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Card, CardContent } from "@/components/ui/card";

export default async function RegisterPage() {
  const { dict } = await getServerI18n();

  return (
    <Container className="py-10 sm:py-14">
      <div className="mx-auto mb-6 flex max-w-md justify-center"><BrandLogo className="h-auto w-44" priority /></div>
      <div className="mx-auto max-w-md text-center"><PageHeader
        title={dict.pages.registerTitle}
        description={dict.auth.registerSub}
      /></div>
      <Card className="mx-auto max-w-md shadow-card"><CardContent className="p-6 sm:p-8"><Suspense fallback={<p className="text-sm text-muted-foreground">جارٍ تجهيز إنشاء الحساب…</p>}><RegisterForm /></Suspense></CardContent></Card>
    </Container>
  );
}
import { Suspense } from "react";
