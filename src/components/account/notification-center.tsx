"use client";

import { useMemo, useState } from "react";
import { Bell, CheckCircle2, Clock3, Gavel, RefreshCcw, Trophy, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

type Category = "all" | "bids" | "accepted" | "rejected" | "ended" | "wallet";
const initialNotes = [
  { id: 1, category: "bids", icon: Gavel, title: "تم تجاوز مزايدتك", desc: "ارتفعت المزايدة على مرسيدس AMG GT. يمكنك مراجعة المزاد قبل الإغلاق.", time: "منذ 4 دقائق", unread: true },
  { id: 2, category: "accepted", icon: CheckCircle2, title: "تم قبول السيارة", desc: "سيارتك اجتازت المراجعة وأصبحت جاهزة لتحديد المزاد.", time: "منذ ساعتين", unread: true },
  { id: 3, category: "wallet", icon: RefreshCcw, title: "عاد العربون إلى محفظتك", desc: "تمت إعادة 2,500 ر.س. إلى الرصيد المتاح.", time: "أمس", unread: false },
  { id: 4, category: "bids", icon: Clock3, title: "بدأ المزاد", desc: "بدأ المزاد على تويوتا كامري 2025.", time: "أمس", unread: false },
  { id: 5, category: "ended", icon: Trophy, title: "انتهى المزاد", desc: "فزت بمزاد تويوتا لاندكروزر. راجع الخطوة التالية.", time: "قبل 3 أيام", unread: false },
] as const;

export function NotificationCenter() {
  const [active, setActive] = useState<Category>("all");
  const [read, setRead] = useState<number[]>(initialNotes.filter((note) => !note.unread).map((note) => note.id));
  const tabs: Array<[Category, string]> = [["all", "الكل"], ["bids", "المزايدات"], ["accepted", "القبول"], ["rejected", "الرفض"], ["ended", "انتهاء المزاد"], ["wallet", "المحفظة"]];
  const notes = useMemo(() => active === "all" ? initialNotes : initialNotes.filter((note) => note.category === active), [active]);
  const unread = initialNotes.filter((note) => !read.includes(note.id)).length;
  return <>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><h1 className="text-3xl font-black">الإشعارات</h1>{unread > 0 && <span className="rounded-full bg-live px-2 py-0.5 text-xs font-black text-white">{unread.toLocaleString("ar-SA")} جديد</span>}</div><Button variant="outline" disabled={unread === 0} onClick={() => setRead(initialNotes.map((note) => note.id))}>تحديد الكل كمقروء</Button></div>
    <div className="mb-4 flex gap-1 overflow-x-auto pb-2" role="tablist">{tabs.map(([id, label]) => { const count = initialNotes.filter((note) => (id === "all" || note.category === id) && !read.includes(note.id)).length; return <button key={id} type="button" role="tab" aria-selected={active === id} onClick={() => setActive(id)} className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-bold ${active === id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>{label}{count > 0 && <span className={`rounded-full px-1.5 text-[10px] ${active === id ? "bg-white/20" : "bg-live text-white"}`}>{count}</span>}</button>; })}</div>
    {notes.length ? <Card className="overflow-hidden shadow-card"><CardContent className="divide-y p-0">{notes.map((note) => { const Icon = note.icon; const isUnread = !read.includes(note.id); return <button key={note.id} type="button" onClick={() => setRead((current) => [...new Set([...current, note.id])])} className={`flex w-full gap-4 p-5 text-start transition hover:bg-muted/50 ${isUnread ? "bg-primary/[.035]" : ""}`}><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span><span className="min-w-0 flex-1"><span className="flex items-start justify-between gap-3"><strong>{note.title}</strong>{isUnread && <span className="mt-1 size-2 shrink-0 rounded-full bg-primary"/>}</span><span className="mt-1 block text-sm leading-6 text-muted-foreground">{note.desc}</span><span className="mt-2 block text-xs text-muted-foreground">{note.time}</span></span></button>; })}</CardContent></Card> : <EmptyState icon={active === "rejected" ? <XCircle className="size-9"/> : <Bell className="size-9"/>} title="لا توجد إشعارات هنا" description="ستظهر التحديثات الجديدة في هذا القسم فور وصولها." />}
  </>;
}
