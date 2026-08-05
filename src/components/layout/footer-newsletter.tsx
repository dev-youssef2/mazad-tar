"use client";

import { FormEvent, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function FooterNewsletter() {
  const [done, setDone] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setDone(true); }
  return <div className="mt-6 rounded-2xl border bg-muted/40 p-4"><p className="font-bold">نشرة مزاد طار</p><p className="mt-1 text-xs leading-5 text-muted-foreground">تنبيهات المزادات والفرص الجديدة مباشرة إلى بريدك.</p>{done ? <p className="mt-3 flex items-center gap-2 text-sm font-bold text-primary" role="status"><CheckCircle2 className="size-4"/> تم تسجيل اهتمامك بالنشرة</p> : <form onSubmit={submit} className="mt-3 flex gap-2"><label htmlFor="footer-email" className="sr-only">البريد الإلكتروني</label><input id="footer-email" required type="email" placeholder="بريدك الإلكتروني" className="h-10 min-w-0 flex-1 rounded-lg border bg-card px-3 text-sm outline-none focus:ring-2 focus:ring-ring"/><Button size="sm" type="submit">اشترك</Button></form>}</div>;
}
