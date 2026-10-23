import { MyBidsDemo } from "@/components/account/demo-account-pages";
import { ModuleUnavailable } from "@/components/system/module-unavailable";
import { isShowcaseDataEnabled } from "@/lib/showcase";

export default function Page() {
  return isShowcaseDataEnabled() ? (
    <MyBidsDemo />
  ) : (
    <ModuleUnavailable
      title="مزايداتي"
      description="سجل المزايدات الفعلي سيظهر بعد تفعيل وحدة حساب المشتري"
      actionHref="/auctions"
      actionLabel="تصفح المزادات"
    />
  );
}
