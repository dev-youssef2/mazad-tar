"use client";

import Link from "next/link";
import { CircleAlert, RefreshCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function SiteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-[65vh] place-items-center px-4 py-10" dir="rtl">
      <section className="w-full max-w-xl rounded-2xl border border-dashed bg-card p-8 text-center shadow-card" role="alert" aria-live="assertive">
        <CircleAlert className="mx-auto size-11 text-destructive" />
        <h1 className="mt-4 text-2xl font-black">تعذر إتمام طلبك الآن</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-muted-foreground">
          ما تم تنفيذ العملية. تحقق من اتصالك ثم حاول مرة ثانية، وبياناتك المحفوظة ما راح تتأثر.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Button type="button" onClick={reset}><RefreshCcw /> حاول مرة ثانية</Button>
          <Button asChild variant="outline"><Link href="/">الصفحة الرئيسية</Link></Button>
        </div>
      </section>
    </main>
  );
}
