import { getServerI18n } from "@/i18n/server";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { UpdatePasswordForm } from "@/components/auth/update-password-form";

export default async function UpdatePasswordPage() {
  const { dict } = await getServerI18n();

  return (
    <Container className="py-10">
      <PageHeader
        title={dict.auth.updatePasswordTitle}
        description={dict.auth.updatePasswordSub}
      />
      <UpdatePasswordForm />
    </Container>
  );
}
