import { getServerI18n } from "@/i18n/server";
import { PlaceholderPage } from "@/components/ui/placeholder-page";

export default async function Page() {
  const { dict } = await getServerI18n();
  return (
    <PlaceholderPage
      title={dict.pages.adminTitle + " — المستخدمون"}
      description={dict.common.comingSoon}
      mockLabel={dict.common.mockOnly}
      comingSoonLabel={dict.common.comingSoon}
    />
  );
}
