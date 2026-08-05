import Link from "next/link";
import { Search } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return <main className="grid min-h-dvh place-items-center bg-muted/30 px-4 py-10 text-center"><div className="w-full max-w-lg rounded-2xl border bg-card p-8 shadow-card"><BrandLogo className="mx-auto h-auto w-44" priority /><p className="mt-8 text-sm font-bold text-primary">الصفحة غير موجودة</p><h1 className="mt-2 text-3xl font-black">ما لقينا الصفحة اللي تدور عليها</h1><p className="mt-3 text-sm leading-7 text-muted-foreground">يمكن تغيّر الرابط أو تم نقل الصفحة. تقدر ترجع للرئيسية أو تكمل البحث في المزادات.</p><div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row"><Button asChild><Link href="/auctions"><Search /> شوف المزادات</Link></Button><Button asChild variant="outline"><Link href="/">الصفحة الرئيسية</Link></Button></div></div></main>;
}
