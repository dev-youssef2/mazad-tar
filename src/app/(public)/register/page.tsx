import { getServerI18n } from "@/i18n/server";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { RegisterForm } from "@/components/auth/register-form";

export default async function RegisterPage() {
  const { dict } = await getServerI18n();

  return (
    <Container className="py-10">
      <PageHeader
        title={dict.pages.registerTitle}
        description={dict.auth.registerSub}
      />
      <RegisterForm />
    </Container>
  );
}
