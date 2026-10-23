import { WalletDemo } from "@/components/account/demo-account-pages";
import { ModuleUnavailable } from "@/components/system/module-unavailable";
import { isShowcaseDataEnabled } from "@/lib/showcase";

export default function WalletPage() {
  return isShowcaseDataEnabled() ? (
    <WalletDemo />
  ) : (
    <ModuleUnavailable
      title="المحفظة"
      description="الأرصدة والمعاملات الفعلية ستظهر بعد تفعيل الوحدة المالية"
      actionHref="/auctions"
      actionLabel="تصفح المزادات"
    />
  );
}
