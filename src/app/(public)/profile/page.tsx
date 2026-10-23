import { ProfileDemo } from "@/components/account/demo-account-pages";
import { ModuleUnavailable } from "@/components/system/module-unavailable";
import { isShowcaseDataEnabled } from "@/lib/showcase";

export default function Page() {
  return isShowcaseDataEnabled() ? (
    <ProfileDemo />
  ) : (
    <ModuleUnavailable
      title="حسابي"
      description="بيانات الحساب الفعلية ستظهر بعد تفعيل وحدة الملف الشخصي"
      actionHref="/dashboard"
      actionLabel="العودة إلى لوحة الحساب"
    />
  );
}
