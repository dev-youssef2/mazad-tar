import { getServerI18n } from "@/i18n/server";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export default async function ResetPasswordPage() {
  const { dict } = await getServerI18n();

  return (
    <Container className="py-10">
      <PageHeader
        title={dict.auth.resetTitle}
        description={dict.auth.resetSub}
      />
      <ResetPasswordForm />
    </Container>
  );
}
