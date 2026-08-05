"use client";

import { CircleAlert, RefreshCcw } from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export default function PublicError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <Container className="grid min-h-[60vh] place-items-center py-10"><div className="w-full max-w-xl rounded-2xl border border-dashed bg-card p-8 text-center shadow-card" role="alert"><BrandLogo className="mx-auto mb-6 h-auto w-36" /><CircleAlert className="mx-auto h-10 w-10 text-muted-foreground" /><h1 className="mt-4 text-2xl font-black">تعذر عرض الصفحة الآن</h1><p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted-foreground">تحقق من اتصالك، ثم حاول مرة ثانية. إذا استمرت المشكلة، ارجع للصفحة الرئيسية وتابع التصفح.</p><div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row"><Button type="button" onClick={reset}><RefreshCcw /> حاول مرة ثانية</Button><Button asChild variant="outline"><Link href="/">الصفحة الرئيسية</Link></Button></div></div></Container>;
}
