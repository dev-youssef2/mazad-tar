import { LiveNotificationCenter } from "@/components/account/live-notification-center";
import { NotificationsDemo } from "@/components/account/demo-account-pages";
import { ModuleUnavailable } from "@/components/system/module-unavailable";
import { isShowcaseDataEnabled } from "@/lib/showcase";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export default function Page() {
  if (isShowcaseDataEnabled()) return <NotificationsDemo />;

  if (!isSupabaseConfigured()) {
    return (
      <ModuleUnavailable
        title="الإشعارات"
        description="خدمة الإشعارات غير متاحة الآن."
        actionHref="/dashboard"
        actionLabel="العودة إلى لوحة الحساب"
      />
    );
  }

  return <LiveNotificationCenter />;
}
