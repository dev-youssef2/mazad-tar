"use client";

import { useEffect, useMemo, useState } from "react";
import type { MarketplaceItem } from "@/domain/marketplace";
import { MARKETPLACE_STORAGE, readStoredList } from "@/lib/marketplace-storage";
import { MarketplaceSection } from "@/components/marketplace/marketplace-section";

export function PersonalizedDiscovery({ items }: { items: MarketplaceItem[] }) {
  const [recentIds, setRecentIds] = useState<string[]>([]);
  useEffect(() => { setRecentIds(readStoredList(MARKETPLACE_STORAGE.recentVehicles)); }, []);
  const recent = useMemo(() => recentIds.map((id) => items.find((item) => item.vehicleId === id)).filter((item): item is MarketplaceItem => Boolean(item)).slice(0, 6), [items, recentIds]);
  const recommended = useMemo(() => {
    const makes = new Set(recent.map((item) => item.make));
    const matched = items.filter((item) => makes.has(item.make) && !recentIds.includes(item.vehicleId));
    return (matched.length ? matched : [...items].sort((a, b) => b.bidCount - a.bidCount)).slice(0, 6);
  }, [items, recent, recentIds]);
  return <><MarketplaceSection id="recommended" title="قد تناسبك" eyebrow="اختيارات قريبة من اللي شفته" items={recommended} muted emptyState={{ title: "خلّنا نعرف وش يعجبك", description: "شوف كم سيارة، وبعدها نعرض لك خيارات قريبة من اهتمامك.", actionLabel: "شوف السيارات", actionHref: "/auctions" }} /><MarketplaceSection id="recently-viewed" title="شفتها مؤخرًا" items={recent} emptyState={{ title: "ما فتحت أي سيارة إلى الآن", description: "شوف المزادات وافتح السيارات اللي تهمك، وبتلقاها هنا وقت ما تحتاجها.", actionLabel: "شوف المزادات", actionHref: "/auctions" }} /></>;
}
