import { getServerI18n } from "@/i18n/server";
import { mockWallet } from "@/mock/users";
import { formatSar } from "@/lib/format";
import { PlaceholderPage } from "@/components/ui/placeholder-page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function WalletPage() {
  const { dict, locale } = await getServerI18n();

  return (
    <PlaceholderPage
      title={dict.pages.walletTitle}
      description={dict.pages.walletSub}
      mockLabel={dict.common.mockOnly}
      comingSoonLabel={dict.common.comingSoon}
    >
      <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {locale === "ar" ? "الرصيد المتاح" : "Available balance"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-black text-primary">
            {formatSar(mockWallet.balance, locale)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {locale === "ar" ? "عربون محجوز" : "Held deposit"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-black">
            {formatSar(mockWallet.heldDeposit, locale)}
          </CardContent>
        </Card>
      </div>
    </PlaceholderPage>
  );
}
