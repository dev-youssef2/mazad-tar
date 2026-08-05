"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Search } from "lucide-react";
import type { MarketplaceItem } from "@/domain/marketplace";
import { MARKETPLACE_STORAGE, readStoredList } from "@/lib/marketplace-storage";
import { createClientOptional } from "@/lib/supabase/client";
import { favoritesRepository } from "@/repositories/favorites-repository";
import { useAuth } from "@/components/providers/auth-provider";
import { MarketplaceCard } from "@/components/marketplace/marketplace-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";

export function WatchlistGrid() {
  const { user, loading: authLoading, isPresentationAccount } = useAuth();
  const [items, setItems] = useState<MarketplaceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [unavailableCount, setUnavailableCount] = useState(0);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (authLoading) return;
    let active = true;
    setLoading(true);
    setError(false);
    void (async () => {
      let ids = readStoredList(MARKETPLACE_STORAGE.favorites);
      if (user && !isPresentationAccount) { const client = createClientOptional(); if (client) { try { ids = [...new Set([...ids, ...await favoritesRepository.listVehicleIds(client, user.id)])]; } catch { /* local fallback */ } } }
      const values = await Promise.all(ids.map(async (id) => { try { const response = await fetch(`/api/marketplace/vehicles/${id}`); return { item: response.ok ? await response.json() as MarketplaceItem : null, failed: !response.ok && response.status !== 404 }; } catch { return { item: null, failed: true }; } }));
      if (!active) return;
      const available = values.map((value) => value.item).filter((value): value is MarketplaceItem => Boolean(value));
      const failed = values.filter((value) => value.failed).length;
      setItems(available);
      setUnavailableCount(ids.length - available.length);
      setError(ids.length > 0 && available.length === 0 && failed > 0);
      setLoading(false);
    })().catch(() => { if (active) { setError(true); setLoading(false); } });
    return () => { active = false; };
  }, [authLoading, user, isPresentationAccount, retry]);
  if (loading) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="جاري تجهيز قائمة المتابعة">{[0, 1, 2].map((value) => <div key={value} className="overflow-hidden rounded-2xl border bg-card"><Skeleton className="aspect-[16/10] w-full rounded-none" /><div className="space-y-3 p-4"><Skeleton className="h-5 w-3/4" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-10 w-full" /></div></div>)}</div>;
  if (error) return <EmptyState icon={<Heart className="h-8 w-8" />} title="ما قدرنا نعرض قائمة المتابعة" description="قائمتك محفوظة. تأكد من اتصالك وجرّب مرة ثانية." className="min-h-72" role="alert"><Button type="button" variant="outline" onClick={() => setRetry((value) => value + 1)}>جرّب مرة ثانية</Button></EmptyState>;
  if (!items.length) return <EmptyState icon={<Heart className="h-8 w-8" />} title={unavailableCount ? "السيارات المحفوظة لم تعد معروضة" : "قائمة المتابعة فاضية"} description={unavailableCount ? "قد يكون المزاد انتهى أو توقف العرض. شوف السيارات المعروضة الآن." : "اضغط على القلب عند أي سيارة تعجبك، وبتلقاها هنا وقت ما تحتاجها."} className="min-h-72"><Button asChild><Link href="/auctions"><Search /> شوف السيارات</Link></Button></EmptyState>;
  return <div>{unavailableCount > 0 && <p className="mb-4 rounded-xl border bg-muted/40 p-3 text-sm text-muted-foreground" role="status">بعض السيارات المحفوظة لم تعد معروضة، لذلك أظهرنا لك المتاح فقط.</p>}<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((item) => <MarketplaceCard key={item.id} item={item} />)}</div></div>;
}
