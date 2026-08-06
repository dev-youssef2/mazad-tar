"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BadgeCheck,
  BellRing,
  Car,
  CheckCircle2,
  Clock3,
  Gavel,
  RefreshCcw,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  Users,
  WalletCards,
} from "lucide-react";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ADMIN_PRESENTATION_VEHICLES } from "@/mock/admin-presentation";
import { formatSar } from "@/lib/format";

function Stat({ icon: Icon, label, value, note }: { icon: typeof Car; label: string; value: string; note: string }) {
  return <Card><CardContent className="p-5"><div className="flex items-start justify-between gap-3"><span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span><strong className="text-2xl font-black">{value}</strong></div><p className="mt-4 font-bold">{label}</p><p className="mt-1 text-xs text-muted-foreground">{note}</p></CardContent></Card>;
}

export function AdminOverview() {
  return <Container className="py-8"><PageHeader title="لوحة الإدارة" description="نظرة تشغيلية على نشاط المنصة والمهام التي تحتاج إجراء" actions={<Button asChild><Link href="/admin/vehicles">طلبات المراجعة</Link></Button>} /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Stat icon={Gavel} label="مزادات مباشرة" value="8" note="126 مزايدة اليوم"/><Stat icon={Clock3} label="بانتظار المراجعة" value="3" note="أقدم طلب منذ ساعتين"/><Stat icon={Users} label="المستخدمون" value="1,284" note="34 مستخدمًا هذا الأسبوع"/><Stat icon={WalletCards} label="حركة المحافظ" value={formatSar(184500)} note="إيداعات واستردادات اليوم"/></div><div className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_.8fr]"><Card><CardHeader><CardTitle>المهام ذات الأولوية</CardTitle></CardHeader><CardContent className="space-y-3">{ADMIN_PRESENTATION_VEHICLES.map((vehicle, index)=><Link key={vehicle.id} href={`/admin/vehicles/${vehicle.id}`} className="flex items-center gap-3 rounded-xl border p-4 transition hover:border-primary/30 hover:bg-muted/30"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700"><Car className="size-5"/></span><span className="min-w-0 flex-1"><strong className="block truncate">{vehicle.title}</strong><span className="text-xs text-muted-foreground">{vehicle.city} · وصل {index === 0 ? "منذ ساعتين" : `منذ ${index + 3} ساعات`}</span></span><Badge variant="warning">مراجعة</Badge></Link>)}</CardContent></Card><Card><CardHeader><CardTitle>حالة المنصة</CardTitle></CardHeader><CardContent className="space-y-3">{[[CheckCircle2,"المزادات المباشرة","تعمل بصورة طبيعية"],[ShieldCheck,"التحقق والحماية","جميع الأنظمة مستقرة"],[BellRing,"الإشعارات","تم إرسال 248 تنبيهًا"]].map(([Icon,title,note])=><div key={String(title)} className="flex gap-3 rounded-xl bg-muted/45 p-4"><Icon className="size-5 shrink-0 text-emerald-600"/><div><strong className="text-sm">{String(title)}</strong><p className="mt-1 text-xs text-muted-foreground">{String(note)}</p></div></div>)}</CardContent></Card></div></Container>;
}

const auctions = [
  ["AUC-1048", "تويوتا كامري 2025", "مباشر", "87,500 ر.س.", "42 مزايدة"],
  ["AUC-1047", "نيسان باترول 2023", "مباشر", "286,000 ر.س.", "31 مزايدة"],
  ["AUC-1052", "لكزس LX 2022", "قادم", "320,000 ر.س.", "يبدأ غدًا"],
  ["AUC-1041", "مرسيدس AMG GT 2022", "مكتمل", "414,500 ر.س.", "تم البيع"],
];

export function AdminAuctions() {
  const [query,setQuery]=useState(""); const filtered=auctions.filter((row)=>row.join(" ").includes(query));
  return <Container className="py-8"><PageHeader title="إدارة المزادات" description="متابعة المزادات المباشرة والقادمة والنتائج النهائية"/><div className="mb-5 grid gap-3 sm:grid-cols-3"><Stat icon={Activity} label="مباشرة الآن" value="8" note="نشاط طبيعي"/><Stat icon={Clock3} label="مزادات قادمة" value="12" note="خلال 7 أيام"/><Stat icon={BadgeCheck} label="مكتملة" value="47" note="هذا الشهر"/></div><Card><CardHeader><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><CardTitle>سجل المزادات</CardTitle><div className="relative w-full sm:w-72"><Search className="absolute start-3 top-3.5 size-4 text-muted-foreground"/><Input value={query} onChange={(event)=>setQuery(event.target.value)} placeholder="ابحث برقم المزاد أو السيارة" className="ps-10"/></div></div></CardHeader><CardContent className="space-y-3">{filtered.map(([id,title,status,price,note])=><div key={id} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-[1fr_auto_auto] sm:items-center"><div><p className="text-xs font-bold text-primary">{id}</p><strong>{title}</strong><p className="mt-1 text-xs text-muted-foreground">{note}</p></div><div className="font-black text-primary">{price}</div><Badge variant={status==="مباشر"?"live":status==="قادم"?"softUpcoming":"success"}>{status}</Badge></div>)}</CardContent></Card></Container>;
}

const users = [["عبدالله العتيبي","05•• ••• 4821","الرياض","موثّق","12 مزادًا"],["محمد القحطاني","05•• ••• 7354","جدة","موثّق","8 مزادات"],["معرض النخبة","01• ••• 2098","الدمام","تاجر","24 مزادًا"],["سارة الحربي","05•• ••• 1162","الرياض","موثّق","3 مزادات"]];
export function AdminUsers(){const [query,setQuery]=useState("");const filtered=users.filter((row)=>row.join(" ").includes(query));return <Container className="py-8"><PageHeader title="إدارة المستخدمين" description="متابعة الحسابات وحالات التحقق والنشاط"/><div className="mb-5 grid gap-3 sm:grid-cols-3"><Stat icon={Users} label="إجمالي المستخدمين" value="1,284" note="+34 هذا الأسبوع"/><Stat icon={UserCheck} label="حسابات موثّقة" value="1,096" note="85.4% من الحسابات"/><Stat icon={ShieldCheck} label="مراجعات مطلوبة" value="6" note="تحتاج إجراء"/></div><Card><CardHeader><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><CardTitle>دليل المستخدمين</CardTitle><Input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="ابحث بالاسم أو المدينة" className="sm:max-w-xs"/></div></CardHeader><CardContent className="space-y-3">{filtered.map(([name,phone,city,status,activity])=><div key={name} className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 font-black text-primary">{name.slice(0,1)}</span><div className="min-w-0 flex-1"><strong>{name}</strong><p className="text-xs text-muted-foreground">{phone} · {city}</p></div><span className="text-xs font-bold text-muted-foreground">{activity}</span><Badge variant="success">{status}</Badge></div>)}</CardContent></Card></Container>}

export function AdminWallet(){const operations=[["إيداع","عبدالله العتيبي","+ 10,000 ر.س.","مكتمل"],["حجز عربون","مزاد AUC-1048","- 2,500 ر.س.","محجوز"],["استرداد","محمد القحطاني","+ 5,000 ر.س.","مكتمل"],["تسوية مزاد","AUC-1041","414,500 ر.س.","قيد المعالجة"]];return <Container className="py-8"><PageHeader title="إدارة المحافظ" description="متابعة الأرصدة والحجوزات والاستردادات والتسويات"/><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Stat icon={WalletCards} label="الأرصدة المتاحة" value={formatSar(842500)} note="إجمالي محافظ المستخدمين"/><Stat icon={Clock3} label="مبالغ محجوزة" value={formatSar(96500)} note="عربون مزادات نشطة"/><Stat icon={RefreshCcw} label="استردادات اليوم" value={formatSar(27500)} note="9 عمليات مكتملة"/><Stat icon={CheckCircle2} label="تسويات مكتملة" value="18" note="خلال آخر 24 ساعة"/></div><Card className="mt-6"><CardHeader><CardTitle>آخر الحركات المالية</CardTitle></CardHeader><CardContent className="space-y-3">{operations.map(([type,source,amount,status])=><div key={`${type}-${source}`} className="grid gap-2 rounded-xl border p-4 sm:grid-cols-[1fr_auto_auto] sm:items-center"><div><strong>{type}</strong><p className="text-xs text-muted-foreground">{source}</p></div><strong className="text-primary">{amount}</strong><Badge variant={status==="مكتمل"?"success":status==="محجوز"?"warning":"info"}>{status}</Badge></div>)}</CardContent></Card></Container>}

export function AdminSettings(){const [saved,setSaved]=useState(false);const [values,setValues]=useState({autoExtend:true,notifications:true,review:true,maintenance:false});const rows=useMemo(()=>[["autoExtend","التمديد التلقائي للمزادات","تمديد المزاد عند وصول مزايدة في الدقائق الأخيرة"],["notifications","إشعارات العمليات المهمة","تنبيه فريق الإدارة بالمراجعات والتسويات"],["review","مراجعة السيارات قبل النشر","إلزام اعتماد بيانات السيارة والمستندات"],["maintenance","وضع الصيانة","إيقاف دخول المستخدمين مؤقتًا عند أعمال الصيانة"]] as const,[]);return <Container className="py-8"><PageHeader title="إعدادات المنصة" description="السياسات التشغيلية والتنبيهات وضوابط النشر" actions={<Button onClick={()=>{setSaved(true);setTimeout(()=>setSaved(false),2500)}}><Save/> حفظ التغييرات</Button>}/>{saved&&<p className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-800" role="status">تم حفظ إعدادات المنصة بنجاح.</p>}<div className="grid gap-6 xl:grid-cols-[1fr_320px]"><Card><CardHeader><CardTitle className="flex items-center gap-2"><SlidersHorizontal className="text-primary"/> الإعدادات التشغيلية</CardTitle></CardHeader><CardContent className="divide-y p-0">{rows.map(([key,title,note])=><label key={key} className="flex cursor-pointer items-center gap-4 px-5 py-5"><span className="min-w-0 flex-1"><strong>{title}</strong><span className="mt-1 block text-xs text-muted-foreground">{note}</span></span><input type="checkbox" checked={values[key]} onChange={(event)=>setValues((current)=>({...current,[key]:event.target.checked}))} className="size-5 accent-primary"/></label>)}</CardContent></Card><Card><CardHeader><CardTitle>بيانات التشغيل</CardTitle></CardHeader><CardContent className="space-y-3 text-sm"><p className="flex justify-between gap-3"><span className="text-muted-foreground">العملة</span><strong>ريال سعودي</strong></p><p className="flex justify-between gap-3"><span className="text-muted-foreground">المنطقة الزمنية</span><strong>الرياض</strong></p><p className="flex justify-between gap-3"><span className="text-muted-foreground">اللغة الافتراضية</span><strong>العربية</strong></p><p className="flex justify-between gap-3"><span className="text-muted-foreground">حالة المنصة</span><Badge variant="success">تعمل</Badge></p></CardContent></Card></div></Container>}
