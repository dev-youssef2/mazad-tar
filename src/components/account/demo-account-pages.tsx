"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Bell,
  Car,
  ChevronLeft,
  CircleDollarSign,
  CreditCard,
  Gavel,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  RefreshCcw,
  Settings,
  ShieldCheck,
  Star,
  WalletCards,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { formatSar } from "@/lib/format";
import { NotificationCenter } from "@/components/account/notification-center";
import { AuthMessage } from "@/components/auth/auth-message";

const demoUser = {
  name: "أبو سلطان",
  role: "حساب فردي",
  phone: "05•• ••• 4821",
  email: "demo@mazadtar.sa",
  city: "الرياض",
  rating: "4.8",
};

function Stat({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: typeof Car;
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <Card className="shadow-card">
      <CardContent className="flex items-center gap-4 p-5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-0.5 text-xl font-black">{value}</p>
          {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

export function ProfileDemo() {
  const rows = [
    [Phone, "رقم الجوال", demoUser.phone],
    [Mail, "البريد الإلكتروني", demoUser.email],
    [MapPin, "المدينة", demoUser.city],
  ] as const;
  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        title="حسابي"
        description="بيانات حسابك ونشاطك وإعدادات الأمان في مكان واحد"
      />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="overflow-hidden shadow-card">
          <div className="h-24 surface-brand" />
          <CardContent className="-mt-11 p-6">
            <div className="grid h-20 w-20 place-items-center rounded-2xl border-4 border-card bg-primary text-2xl font-black text-primary-foreground shadow-lg">
              أ س
            </div>
            <h2 className="mt-4 text-xl font-black">{demoUser.name}</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge variant="secondary">{demoUser.role}</Badge>
              <Badge variant="success">
                <ShieldCheck /> موثّق الجوال
              </Badge>
            </div>
            <div className="mt-6 space-y-4">
              {rows.map(([Icon, label, value]) => (
                <div key={label} className="flex gap-3">
                  <Icon className="mt-0.5 h-4 w-4 text-primary" />
                  <div>
                    <p className="text-xs text-muted-foreground">{label}</p>
                    <p className="mt-0.5 text-sm font-bold">{value}</p>
                  </div>
                </div>
              ))}
            </div>
            <Button asChild variant="outline" className="mt-6 w-full"><Link href="#account-settings">إدارة الحساب</Link></Button>
          </CardContent>
        </Card>
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat
              icon={Star}
              label="تقييم الحساب"
              value={demoUser.rating}
              note="من 5"
            />
            <Stat
              icon={Car}
              label="السيارات"
              value="3"
              note="سيارتان مكتملتان"
            />
            <Stat
              icon={Gavel}
              label="المزادات"
              value="12"
              note="4 مزادات حالية"
            />
          </div>
          <Card id="account-settings" className="scroll-mt-24 shadow-card">
            <CardHeader>
              <CardTitle>الإعدادات</CardTitle>
            </CardHeader>
            <CardContent className="divide-y p-0">
              {[
                [Bell, "إعدادات الإشعارات", "حدد التنبيهات التي تصلك", "/notifications"],
                [LockKeyhole, "التحقق والأمان", "راجع حماية حسابك", "#verification"],
                [Settings, "تفضيلات الحساب", "المدينة وطريقة العرض", "#preferences"],
              ].map(([Icon, title, sub, href]) => (
                <Link
                  key={title as string}
                  href={href as string}
                  className="flex min-h-20 w-full items-center gap-4 px-5 text-start transition-colors hover:bg-muted/50"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-muted">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="flex-1">
                    <span className="block font-bold">{title as string}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {sub as string}
                    </span>
                  </span>
                  <ChevronLeft className="h-4 w-4 text-muted-foreground" />
                </Link>
              ))}
            </CardContent>
          </Card>
          <div className="grid gap-4 sm:grid-cols-2">
            <Card id="verification" className="scroll-mt-24 shadow-card"><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="text-primary"/>التحقق</CardTitle></CardHeader><CardContent className="space-y-3 text-sm"><p className="flex items-center justify-between rounded-xl bg-muted/50 p-3"><span>رقم الجوال</span><Badge variant="success">موثّق</Badge></p><p className="flex items-center justify-between rounded-xl bg-muted/50 p-3"><span>البريد الإلكتروني</span><Badge variant="success">موثّق</Badge></p><p className="text-xs text-muted-foreground">تظهر حالات التحقق الفعلية بعد تفعيل الحساب.</p></CardContent></Card>
            <Card className="shadow-card"><CardHeader><CardTitle className="flex items-center gap-2"><LockKeyhole className="text-primary"/>الجلسات</CardTitle></CardHeader><CardContent><div className="rounded-xl border p-4"><div className="flex items-center justify-between gap-3"><strong className="text-sm">هذا الجهاز</strong><Badge variant="success">نشطة الآن</Badge></div><p className="mt-2 text-xs text-muted-foreground">Chrome · الرياض · آخر نشاط الآن</p></div></CardContent></Card>
          </div>
          <Card id="preferences" className="scroll-mt-24 shadow-card"><CardHeader><CardTitle>تفضيلات الحساب</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2"><label className="grid gap-2 text-sm font-bold">المدينة<select defaultValue="الرياض" className="h-11 rounded-xl border bg-background px-3 font-normal"><option>الرياض</option><option>جدة</option><option>الدمام</option></select></label><label className="grid gap-2 text-sm font-bold">لغة التنبيهات<select defaultValue="العربية" className="h-11 rounded-xl border bg-background px-3 font-normal"><option>العربية</option><option>English</option></select></label></CardContent></Card>
        </div>
      </div>
    </Container>
  );
}

export function WalletDemo() {
  const [financialNotice, setFinancialNotice] = useState("");
  const showFinancialNotice = () =>
    setFinancialNotice(
      "سيتم تفعيل العمليات المالية عند الإطلاق الرسمي للمنصة.",
    );
  const operations = [
    [
      "استرداد عربون",
      "مزاد تويوتا لاندكروزر 2022",
      "+ 500 ر.س.",
      "تم الاسترداد",
    ],
    ["حجز عربون", "مزاد تويوتا كامري 2025", "- 500 ر.س.", "محجوز"],
    ["إضافة رصيد", "تحويل بنكي", "+ 2,500 ر.س.", "مكتمل"],
  ];
  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        title="المحفظة"
        description="تابع رصيدك والعربون المحجوز وحركة المحفظة"
        actions={<div className="flex flex-wrap gap-2"><Button type="button" onClick={showFinancialNotice}><CreditCard /> إيداع</Button><Button type="button" variant="outline" onClick={showFinancialNotice}><WalletCards /> سحب</Button></div>}
      />
      {financialNotice ? <AuthMessage type="info">{financialNotice}</AuthMessage> : null}
      <Card className="surface-brand overflow-hidden border-0 text-white shadow-xl">
        <CardContent className="grid gap-6 p-6 sm:grid-cols-[1fr_auto] sm:p-8">
          <div>
            <p className="text-sm text-white/70">الرصيد المتاح للمزايدة</p>
            <p className="mt-2 text-4xl font-black">{formatSar(2500, "ar")}</p>
            <p className="mt-3 text-sm text-white/70">
              حالة الرصيد: <strong className="text-white">جاهز للمزايدة</strong>
            </p>
          </div>
          <WalletCards className="h-16 w-16 text-white/25" />
        </CardContent>
      </Card>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Stat
          icon={CircleDollarSign}
          label="الرصيد المتاح"
          value={formatSar(2500, "ar")}
        />
        <Stat
          icon={LockKeyhole}
          label="مبالغ معلّقة"
          value={formatSar(500, "ar")}
        />
        <Stat
          icon={RefreshCcw}
          label="آخر استرداد"
          value={formatSar(500, "ar")}
          note="قبل يومين"
        />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={showFinancialNotice} className="rounded-2xl text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Card className="h-full shadow-card transition hover:-translate-y-0.5 hover:border-primary/30"><CardContent className="flex items-center gap-4 p-5"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><CreditCard className="size-5" /></span><div className="min-w-0 flex-1"><strong>إيداع رصيد</strong><p className="mt-1 text-xs text-muted-foreground">إضافة الرصيد عبر وسائل الدفع المعتمدة.</p></div></CardContent></Card></button>
        <button type="button" onClick={showFinancialNotice} className="rounded-2xl text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Card className="h-full shadow-card transition hover:-translate-y-0.5 hover:border-primary/30"><CardContent className="flex items-center gap-4 p-5"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700"><WalletCards className="size-5" /></span><div className="min-w-0 flex-1"><strong>سحب الرصيد</strong><p className="mt-1 text-xs text-muted-foreground">تحويل الرصيد المتاح إلى الحساب البنكي.</p></div></CardContent></Card></button>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>سجل العمليات</CardTitle>
          </CardHeader>
          <CardContent className="divide-y p-0">
            {operations.map(([title, sub, amount, status]) => (
              <div key={title} className="flex items-center gap-3 px-5 py-4">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-muted">
                  <CreditCard className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {sub}
                  </p>
                </div>
                <div className="text-end">
                  <p className="font-black text-primary">{amount}</p>
                  <p className="text-xs text-muted-foreground">{status}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>كيف يعمل العربون؟</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-6 text-muted-foreground">
            <p>يُحجز العربون عند دخول المزاد للتأكد من جدية المشاركة.</p>
            <p>إذا لم تفز، يعود المبلغ إلى رصيدك المتاح وفق حالة المزاد.</p>
            <p>تظهر تفاصيل الرسوم والتأكيد قبل تنفيذ أي عملية مالية.</p>
            <Button asChild variant="outline" className="w-full">
              <Link href="/how-it-works">اعرف خطوات المزايدة</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </Container>
  );
}

const bids = [
  {
    title: "تويوتا كامري 2025",
    city: "الرياض",
    status: "أنت الأعلى",
    amount: "70,500 ر.س.",
    tone: "success",
    tab: "current",
  },
  {
    title: "مرسيدس AMG GT 2022",
    city: "جدة",
    status: "تم تجاوز مزايدتك",
    amount: "414,500 ر.س.",
    tone: "warning",
    tab: "current",
  },
  {
    title: "تويوتا لاندكروزر 2022",
    city: "الدمام",
    status: "فزت بالمزاد",
    amount: "286,000 ر.س.",
    tone: "success",
    tab: "won",
  },
  {
    title: "لكزس LX 2021",
    city: "الرياض",
    status: "بانتظار التسليم",
    amount: "318,000 ر.س.",
    tone: "soft",
    tab: "delivery",
  },
];

export function MyBidsDemo() {
  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        title="مزايداتي"
        description="تابع مزاداتك الحالية والنتائج والخطوات المطلوبة"
      />
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {[
          "الكل",
          "الحالية",
          "فزت",
          "خسرت",
          "بانتظار الدفع",
          "بانتظار التسليم",
        ].map((x, i) => (
          <button
            key={x}
            className={
              i === 0
                ? "min-h-11 shrink-0 rounded-full bg-primary px-4 text-sm font-bold text-white"
                : "min-h-11 shrink-0 rounded-full border bg-card px-4 text-sm font-bold hover:border-primary/30"
            }
          >
            {x}
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {bids.map((bid) => (
          <Card
            key={bid.title}
            className="shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover"
          >
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">{bid.city}</p>
                  <h2 className="mt-1 text-lg font-black">{bid.title}</h2>
                </div>
                <Badge
                  variant={
                    bid.tone === "warning"
                      ? "warning"
                      : bid.tone === "success"
                        ? "success"
                        : "secondary"
                  }
                >
                  {bid.status}
                </Badge>
              </div>
              <div className="mt-5 flex items-end justify-between border-t pt-4">
                <div>
                  <p className="text-xs text-muted-foreground">آخر مزايدة لك</p>
                  <p className="mt-1 text-xl font-black text-primary">
                    {bid.amount}
                  </p>
                </div>
                <Button asChild variant="outline">
                  <Link href="/auctions/demo-auction-001">تفاصيل المزاد</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </Container>
  );
}

export function NotificationsDemo() {
  return (
    <Container className="py-8 sm:py-10">
      <NotificationCenter />
    </Container>
  );
}
