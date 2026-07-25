import fs from "node:fs";
import path from "node:path";

const root = path.resolve("src/app");

const map = [
  ["(public)/about/page.tsx", "dict.pages.aboutTitle", "dict.common.comingSoon"],
  ["(public)/contact/page.tsx", "dict.pages.contactTitle", "dict.common.comingSoon"],
  ["(public)/help/page.tsx", "dict.pages.helpTitle", "dict.common.comingSoon"],
  ["(public)/login/page.tsx", "dict.pages.loginTitle", "dict.common.comingSoon"],
  ["(public)/register/page.tsx", "dict.pages.registerTitle", "dict.common.comingSoon"],
  ["(public)/profile/page.tsx", "dict.pages.profileTitle", "dict.common.comingSoon"],
  ["(public)/my-bids/page.tsx", "dict.pages.myBidsTitle", "dict.common.comingSoon"],
  ["(public)/my-vehicles/page.tsx", "dict.pages.myVehiclesTitle", "dict.common.comingSoon"],
  ["(public)/favorites/page.tsx", "dict.pages.favoritesTitle", "dict.common.comingSoon"],
  ["(public)/notifications/page.tsx", "dict.pages.notificationsTitle", "dict.common.comingSoon"],
  ["(public)/services/page.tsx", "dict.pages.servicesTitle", "dict.common.comingSoon"],
  ["(public)/terms/page.tsx", "dict.pages.termsTitle", "dict.common.comingSoon"],
  ["(public)/privacy/page.tsx", "dict.pages.privacyTitle", "dict.common.comingSoon"],
  ["(dashboard)/dashboard/page.tsx", "dict.pages.dashboardTitle", "dict.common.comingSoon"],
  ["(dashboard)/dashboard/vehicles/page.tsx", "dict.pages.myVehiclesTitle", "dict.common.comingSoon"],
  ["(dashboard)/dashboard/auctions/page.tsx", "dict.pages.auctionsTitle", "dict.common.comingSoon"],
  ["(admin)/admin/page.tsx", "dict.pages.adminTitle", "dict.common.comingSoon"],
  ["(admin)/admin/auctions/page.tsx", 'dict.pages.adminTitle + " — auctions"', "dict.common.comingSoon"],
  ["(admin)/admin/vehicles/page.tsx", 'dict.pages.adminTitle + " — vehicles"', "dict.common.comingSoon"],
  ["(admin)/admin/users/page.tsx", 'dict.pages.adminTitle + " — users"', "dict.common.comingSoon"],
  ["(admin)/admin/wallet/page.tsx", 'dict.pages.adminTitle + " — wallet"', "dict.common.comingSoon"],
  ["(admin)/admin/settings/page.tsx", 'dict.pages.adminTitle + " — settings"', "dict.common.comingSoon"],
];

for (const [rel, titleExpr, descExpr] of map) {
  const file = path.join(root, rel);
  const content = `import { getServerI18n } from "@/i18n/server";
import { PlaceholderPage } from "@/components/ui/placeholder-page";

export default async function Page() {
  const { dict } = await getServerI18n();
  return (
    <PlaceholderPage
      title={${titleExpr}}
      description={${descExpr}}
      mockLabel={dict.common.mockOnly}
      comingSoonLabel={dict.common.comingSoon}
    />
  );
}
`;
  fs.writeFileSync(file, content, "utf8");
  console.log("ok", rel);
}
