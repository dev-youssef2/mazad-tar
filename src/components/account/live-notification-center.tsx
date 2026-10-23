"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bell, CheckCircle2, CircleDollarSign, Gavel, XCircle } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { createClientOptional } from "@/lib/supabase/client";
import { notificationRepository } from "@/repositories/notification-repository";
import { realtimeService } from "@/services/realtime-service";
import type { Notification } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { AuthMessage } from "@/components/auth/auth-message";

function iconFor(type: string) {
  if (type.includes("reject") || type.includes("failed")) return XCircle;
  if (type.includes("payment") || type.includes("wallet")) return CircleDollarSign;
  if (type.includes("auction") || type.includes("bid")) return Gavel;
  return CheckCircle2;
}

function timeLabel(value: string) {
  return new Date(value).toLocaleString("ar-SA", { dateStyle: "medium", timeStyle: "short" });
}

export function LiveNotificationCenter() {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { setLoading(false); return; }
    const client = createClientOptional();
    if (!client) { setLoading(false); return; }
    let cancelled = false;
    void notificationRepository.listForUser(client, user.id)
      .then((rows) => { if (!cancelled) setItems(rows); })
      .catch(() => { if (!cancelled) setError("تعذر تحميل الإشعارات الآن."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    const channel = realtimeService.subscribeNotifications(client, user.id, (payload) => {
      const next = (payload as { new?: Notification }).new;
      if (!next || next.user_id !== user.id) return;
      setItems((current) => [next, ...current.filter((item) => item.id !== next.id)].slice(0, 40));
    });
    return () => { cancelled = true; void realtimeService.unsubscribe(channel); };
  }, [authLoading, user]);

  const unread = useMemo(() => items.filter((item) => !item.read_at).length, [items]);
  async function markRead(item: Notification) {
    if (item.read_at) return;
    const client = createClientOptional();
    if (!client || !user) return;
    await notificationRepository.markRead(client, user.id, item.id);
    setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, read_at: new Date().toISOString() } : entry));
  }
  async function markAllRead() {
    const client = createClientOptional();
    if (!client || !user || unread === 0) return;
    await notificationRepository.markAllRead(client, user.id);
    const now = new Date().toISOString();
    setItems((current) => current.map((item) => item.read_at ? item : { ...item, read_at: now }));
  }

  if (authLoading || loading) return <p className="text-sm text-muted-foreground">جاري تحميل الإشعارات…</p>;
  if (!user) return <AuthMessage type="info">سجّل الدخول لعرض إشعاراتك.</AuthMessage>;
  if (error) return <AuthMessage type="error">{error}</AuthMessage>;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2"><h1 className="text-3xl font-black">الإشعارات</h1>{unread > 0 ? <span className="rounded-full bg-live px-2 py-0.5 text-xs font-black text-white">{unread.toLocaleString("ar-SA")} جديد</span> : null}</div>
      <Button variant="outline" disabled={!unread} onClick={() => void markAllRead()}>تحديد الكل كمقروء</Button>
    </div>
    {items.length ? <Card className="overflow-hidden shadow-card"><CardContent className="divide-y p-0">{items.map((item) => { const Icon = iconFor(item.type); const content = <span className={`flex w-full gap-4 p-5 text-start transition hover:bg-muted/50 ${!item.read_at ? "bg-primary/[.035]" : ""}`}><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span><span className="min-w-0 flex-1"><span className="flex items-start justify-between gap-3"><strong>{item.title}</strong>{!item.read_at ? <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" /> : null}</span><span className="mt-1 block text-sm leading-6 text-muted-foreground">{item.body}</span><span className="mt-2 block text-xs text-muted-foreground">{timeLabel(item.created_at)}</span></span></span>; return item.link_path ? <Link key={item.id} href={item.link_path} onClick={() => void markRead(item)}>{content}</Link> : <button key={item.id} type="button" onClick={() => void markRead(item)}>{content}</button>; })}</CardContent></Card> : <EmptyState icon={<Bell className="size-9" />} title="لا توجد إشعارات" description="ستظهر التحديثات الجديدة هنا فور وصولها." />}
  </div>;
}
