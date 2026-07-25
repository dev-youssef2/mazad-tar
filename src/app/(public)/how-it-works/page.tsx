import { getServerI18n } from "@/i18n/server";
import { PlaceholderPage } from "@/components/ui/placeholder-page";

export default async function HowItWorksPage() {
  const { dict, locale } = await getServerI18n();
  const steps =
    locale === "ar"
      ? [
          "أنشئ حسابًا وشحن المحفظة (عربون).",
          "تصفح المزادات الحية أو القادمة.",
          "زايد حتى إغلاق المزاد.",
          "ادفع واستلم السيارة حسب إجراءات المنصة.",
          "أو قدّم سيارتك للمزاد.",
        ]
      : [
          "Create an account and fund your wallet.",
          "Browse live or upcoming auctions.",
          "Place bids until the auction ends.",
          "Pay and receive the vehicle.",
          "Or list your vehicle.",
        ];

  return (
    <PlaceholderPage
      title={dict.pages.howTitle}
      description={dict.common.comingSoon}
      mockLabel={dict.common.mockOnly}
      comingSoonLabel={dict.common.comingSoon}
    >
      <ol className="mx-auto max-w-2xl list-decimal space-y-3 pe-5 text-sm font-medium leading-relaxed">
        {steps.map((s) => (
          <li key={s} className="rounded-lg border bg-card px-4 py-3">
            {s}
          </li>
        ))}
      </ol>
    </PlaceholderPage>
  );
}
