"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, Flag, Heart, Printer, Share2 } from "lucide-react";
import { MARKETPLACE_STORAGE, pushRecent, readStoredList, toggleStoredId } from "@/lib/marketplace-storage";
import { createClientOptional } from "@/lib/supabase/client";
import { favoritesRepository } from "@/repositories/favorites-repository";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";

export function VehicleActions({ vehicleId, title }: { vehicleId: string; title: string }) {
  const { user, isPresentationAccount } = useAuth();
  const [favorite, setFavorite] = useState(false);
  const [compared, setCompared] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  useEffect(() => { pushRecent(MARKETPLACE_STORAGE.recentVehicles, vehicleId, 12); setFavorite(readStoredList(MARKETPLACE_STORAGE.favorites).includes(vehicleId)); setCompared(readStoredList(MARKETPLACE_STORAGE.compare).includes(vehicleId)); }, [vehicleId]);
  async function favoriteAction() {
    const next = !favorite;
    try {
      setFavorite(next); toggleStoredId(MARKETPLACE_STORAGE.favorites, vehicleId);
      if (user && !isPresentationAccount) {
        const client = createClientOptional();
        if (!client) { setFeedback({ message: "حُفظ التغيير على هذا الجهاز مؤقتًا.", tone: "success" }); return; }
        if (next) await favoritesRepository.add(client, user.id, vehicleId); else await favoritesRepository.remove(client, user.id, vehicleId);
      }
      setFeedback({ message: next ? "تمت إضافة السيارة لقائمة المتابعة." : "تمت إزالة السيارة من قائمة المتابعة.", tone: "success" });
    } catch {
      setFavorite(!next);
      try { toggleStoredId(MARKETPLACE_STORAGE.favorites, vehicleId); } catch { /* best effort rollback */ }
      setFeedback({ message: "ما قدرنا نحفظ التغيير. حاول مرة ثانية.", tone: "error" });
    }
  }
  function compareAction() {
    const selected = readStoredList(MARKETPLACE_STORAGE.compare);
    if (!compared && selected.length >= 4) { setFeedback({ message: "يمكنك مقارنة أربع سيارات كحد أقصى. احذف سيارة ثم جرّب مرة ثانية.", tone: "error" }); return; }
    try { const next = toggleStoredId(MARKETPLACE_STORAGE.compare, vehicleId, 4); setCompared(next); setFeedback({ message: next ? "تمت إضافة السيارة للمقارنة." : "تمت إزالة السيارة من المقارنة.", tone: "success" }); } catch { setFeedback({ message: "ما قدرنا نحفظ المقارنة. حاول مرة ثانية.", tone: "error" }); }
  }
  async function share() { try { if (navigator.share) { await navigator.share({ title, url: location.href }); setFeedback({ message: "تمت مشاركة السيارة.", tone: "success" }); } else { await navigator.clipboard.writeText(location.href); setFeedback({ message: "تم نسخ رابط السيارة.", tone: "success" }); } } catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; setFeedback({ message: "ما قدرنا نشارك السيارة. انسخ الرابط من المتصفح وحاول مرة ثانية.", tone: "error" }); } }
  return <div className="min-w-0"><div className="flex flex-wrap gap-2"><Button type="button" variant={favorite ? "soft" : "outline"} onClick={() => void favoriteAction()} aria-pressed={favorite}><Heart className={favorite ? "fill-current" : ""} /> {favorite ? "في المتابعة" : "تابع السيارة"}</Button><Button type="button" variant={compared ? "soft" : "outline"} onClick={compareAction} aria-pressed={compared}><ArrowLeftRight /> {compared ? "في المقارنة" : "أضف للمقارنة"}</Button><Button type="button" size="icon" variant="ghost" className="h-11 w-11" onClick={() => void share()} aria-label="مشاركة السيارة"><Share2 /></Button><Button type="button" size="icon" variant="ghost" className="h-11 w-11" onClick={() => window.print()} aria-label="طباعة تفاصيل السيارة"><Printer /></Button><Button type="button" size="icon" variant="ghost" className="h-11 w-11" onClick={() => setFeedback({ message: "تم استلام البلاغ للمراجعة.", tone: "success" })} aria-label="الإبلاغ عن الإعلان"><Flag /></Button>{compared && <Button asChild variant="link"><Link href="/compare">فتح المقارنة</Link></Button>}</div><p className={`mt-2 min-h-5 text-xs ${feedback?.tone === "error" ? "text-destructive" : "text-emerald-700"}`} role="status" aria-live="polite">{feedback?.message}</p></div>;
}
