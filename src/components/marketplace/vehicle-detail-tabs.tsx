"use client";

import { useState } from "react";
import { CheckCircle2, CircleHelp, ClipboardCheck, Gavel, History } from "lucide-react";
import { cn } from "@/lib/utils";

type Tab = "specs" | "inspection" | "history" | "bids" | "faq";

export function VehicleDetailTabs({ specs, inspection, bidCount }: { specs: Array<[string, string | number]>; inspection: Array<[string, string]>; bidCount: number }) {
  const [active, setActive] = useState<Tab>("specs");
  const tabs: Array<[Tab, string, typeof CheckCircle2]> = [["specs", "المواصفات", CheckCircle2], ["inspection", "الفحص", ClipboardCheck], ["history", "تاريخ السيارة", History], ["bids", "سجل المزاد", Gavel], ["faq", "الأسئلة الشائعة", CircleHelp]];
  return <section className="overflow-hidden rounded-2xl border bg-card shadow-sm" aria-labelledby="vehicle-info-title"><div className="border-b p-5"><h2 id="vehicle-info-title" className="text-xl font-black">معلومات السيارة</h2><div className="mt-4 flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="تفاصيل السيارة">{tabs.map(([id, label, Icon]) => <button key={id} type="button" role="tab" aria-selected={active === id} onClick={() => setActive(id)} className={cn("inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2", active === id ? "bg-primary text-primary-foreground" : "bg-muted/60 text-muted-foreground hover:text-foreground")}><Icon className="size-4"/>{label}</button>)}</div></div><div className="p-5" role="tabpanel">
    {active === "specs" && <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3">{specs.map(([label, value]) => <div key={label} className="bg-card p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-sm font-bold">{value}</p></div>)}</div>}
    {active === "inspection" && <div className="grid gap-3 sm:grid-cols-2">{inspection.map(([label, value]) => <div key={label} className="flex justify-between rounded-xl border p-3 text-sm"><span className="text-muted-foreground">{label}</span><strong>{value}</strong></div>)}</div>}
    {active === "history" && <div className="space-y-3 text-sm"><p className="flex gap-3 rounded-xl bg-muted/50 p-4"><CheckCircle2 className="size-5 shrink-0 text-primary"/>بيانات الملكية والصيانة المتاحة جُمعت في ملف العرض.</p><p className="text-muted-foreground">يعرض هذا القسم ملخص المعلومات المنشورة فقط، دون افتراض وجود مستندات غير مرفقة.</p></div>}
    {active === "bids" && <div className="rounded-xl bg-muted/50 p-5 text-center"><Gavel className="mx-auto size-7 text-primary"/><strong className="mt-2 block text-xl">{bidCount.toLocaleString("ar-SA")} مزايدة</strong><p className="mt-1 text-sm text-muted-foreground">السجل التفصيلي والتحديث المباشر متاحان داخل غرفة المزاد.</p></div>}
    {active === "faq" && <div className="space-y-2">{[["هل البيانات نهائية؟", "راجع حالة الفحص والمستندات المنشورة قبل المزايدة."], ["هل يمكن معاينة السيارة؟", "تظهر خيارات المعاينة وفق سياسة كل مزاد."], ["متى تصبح المزايدة ملزمة؟", "بعد مراجعة القيمة وتأكيدها داخل غرفة المزاد."]].map(([q, a]) => <details key={q} className="rounded-xl border px-4"><summary className="cursor-pointer py-4 font-bold">{q}</summary><p className="border-t pb-4 pt-3 text-sm text-muted-foreground">{a}</p></details>)}</div>}
  </div></section>;
}
