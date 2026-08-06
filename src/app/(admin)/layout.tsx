import Link from "next/link";
import { SiteHeader } from "@/components/layout/site-header";
import { AdminSidebar } from "@/components/layout/admin-sidebar";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <div className="flex flex-1 flex-col lg:flex-row">
        <AdminSidebar />
        <div className="flex-1 overflow-auto">
          <div className="border-b bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
            <Link href="/" className="font-bold text-primary hover:underline">
              ← الرئيسية
            </Link>
            {" · "}
            لوحة الإدارة
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
