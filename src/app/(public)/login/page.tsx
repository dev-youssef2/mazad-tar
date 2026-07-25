import { getServerI18n } from "@/i18n/server";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { LoginForm } from "@/components/auth/login-form";

export default async function LoginPage() {
  const { dict } = await getServerI18n();

  return (
    <Container className="py-10">
      <PageHeader
        title={dict.pages.loginTitle}
        description={dict.auth.loginSub}
      />
      <LoginForm />
    </Container>
  );
}
