"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Clock3,
  Flame,
  Fuel,
  Gauge,
  Gavel,
  Heart,
  FileCheck2,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import type { MarketplaceItem } from "@/domain/marketplace";
import { auctionHeat } from "@/domain/marketplace";
import { formatSar } from "@/lib/format";
import {
  MARKETPLACE_STORAGE,
  readStoredList,
  toggleStoredId,
} from "@/lib/marketplace-storage";
import { createClientOptional } from "@/lib/supabase/client";
import { favoritesRepository } from "@/repositories/favorites-repository";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { localizeVehicleName, vehicleLabel } from "@/lib/vehicle-labels";

function remaining(iso: string) {
  const minutes = Math.max(
    0,
    Math.floor((Date.parse(iso) - Date.now()) / 60000),
  );
  if (minutes >= 1440) return `${Math.floor(minutes / 1440)} يوم`;
  if (minutes >= 60) return `${Math.floor(minutes / 60)} س ${minutes % 60} د`;
  return `${minutes} دقيقة`;
}

function elapsed(iso: string) {
  const hours = Math.max(
    1,
    Math.floor((Date.now() - Date.parse(iso)) / 3600000),
  );
  return hours >= 24 ? `${Math.floor(hours / 24)} يوم` : `${hours} ساعة`;
}

export function MarketplaceCard({
  item,
  priority = false,
  compact = false,
}: {
  item: MarketplaceItem;
  priority?: boolean;
  compact?: boolean;
}) {
  const { user, isPresentationAccount } = useAuth();
  const [favorite, setFavorite] = useState(false);
  const [compared, setCompared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [feedback, setFeedback] = useState<{
    message: string;
    tone: "success" | "error";
  } | null>(null);
  const heat = useMemo(() => auctionHeat(item), [item]);

  useEffect(() => {
    setFavorite(
      readStoredList(MARKETPLACE_STORAGE.favorites).includes(item.vehicleId),
    );
    setCompared(
      readStoredList(MARKETPLACE_STORAGE.compare).includes(item.vehicleId),
    );
    if (!user || isPresentationAccount) return;
    const client = createClientOptional();
    if (!client) return;
    void favoritesRepository
      .listVehicleIds(client, user.id)
      .then((ids) => setFavorite(ids.includes(item.vehicleId)))
      .catch(() => undefined);
  }, [item.vehicleId, user, isPresentationAccount]);

  async function toggleFavorite() {
    if (busy) return;
    setBusy(true);
    const next = !favorite;
    try {
      setFavorite(next);
      toggleStoredId(MARKETPLACE_STORAGE.favorites, item.vehicleId);
      if (user && !isPresentationAccount) {
        const client = createClientOptional();
        if (client) {
          if (next)
            await favoritesRepository.add(client, user.id, item.vehicleId);
          else
            await favoritesRepository.remove(client, user.id, item.vehicleId);
        } else {
          setFeedback({
            message: "حُفظ التغيير على هذا الجهاز مؤقتًا.",
            tone: "success",
          });
          return;
        }
      }
      setFeedback({
        message: next
          ? "تمت إضافة السيارة لقائمة المتابعة."
          : "تمت إزالة السيارة من قائمة المتابعة.",
        tone: "success",
      });
    } catch {
      setFavorite(!next);
      try {
        toggleStoredId(MARKETPLACE_STORAGE.favorites, item.vehicleId);
      } catch {
        /* best effort rollback */
      }
      setFeedback({
        message: "ما قدرنا نحفظ التغيير. حاول مرة ثانية.",
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  function toggleCompare() {
    const selected = readStoredList(MARKETPLACE_STORAGE.compare);
    if (!compared && selected.length >= 4) {
      setFeedback({
        message:
          "يمكنك مقارنة أربع سيارات كحد أقصى. احذف سيارة ثم جرّب مرة ثانية.",
        tone: "error",
      });
      return;
    }
    try {
      const next = toggleStoredId(
        MARKETPLACE_STORAGE.compare,
        item.vehicleId,
        4,
      );
      setCompared(next);
      setFeedback({
        message: next
          ? "تمت إضافة السيارة للمقارنة."
          : "تمت إزالة السيارة من المقارنة.",
        tone: "success",
      });
    } catch {
      setFeedback({
        message: "ما قدرنا نحفظ المقارنة. حاول مرة ثانية.",
        tone: "error",
      });
    }
  }

  const expiredByTime =
    (item.status === "live" || item.status === "paused") &&
    Date.parse(item.endsAt) <= Date.now();
  const displayStatus = expiredByTime ? "ended" : item.status;
  const target = displayStatus === "upcoming" ? item.startsAt : item.endsAt;
  const statusLabel =
    displayStatus === "live"
      ? "مزاد مباشر"
      : displayStatus === "upcoming"
        ? "مزاد قادم"
        : displayStatus === "paused"
          ? "المزاد متوقف"
          : "انتهى المزاد";
  const statusVariant =
    displayStatus === "live"
      ? "live"
      : displayStatus === "upcoming"
        ? "softUpcoming"
        : displayStatus === "paused"
          ? "warning"
          : "softEnded";
  const timeLabel =
    displayStatus === "upcoming"
      ? `يبدأ بعد ${remaining(target)}`
      : displayStatus === "ended"
        ? `انتهى قبل ${elapsed(target)}`
        : `باقي ${remaining(target)}`;
  const endingInMinutes = Math.floor((Date.parse(item.endsAt) - Date.now()) / 60000);
  const isEndingSoon = displayStatus === "live" && endingInMinutes > 0 && endingInMinutes < 5;
  const isEnded = displayStatus === "ended";
  const hasInspectionReport = Boolean(
    item.engineStatus && item.gearboxStatus && item.chassisStatus,
  );
  const isVerifiedSeller = item.seller.seller_type !== "individual";
  return (
    <article className={cn("group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/25 hover:shadow-card-hover", isEnded && "bg-card/75 saturate-[.72] hover:saturate-100")}>
      <div
        className={cn(
          "relative overflow-hidden bg-muted",
          compact ? "aspect-[16/10]" : "aspect-[16/10]",
        )}
      >
        {item.imageUrl ? (
          <Image
            src={item.imageUrl}
            alt={localizeVehicleName(item.title)}
            fill
            priority={priority}
            onLoad={() => setImageLoaded(true)}
            className={cn("object-cover transition duration-700 group-hover:scale-[1.05]", imageLoaded ? "blur-0 opacity-100" : "scale-[1.03] blur-lg opacity-70")}
            sizes="(max-width:640px) 92vw, (max-width:1024px) 48vw, 31vw"
          />
        ) : (
          <div className="grid h-full place-items-center text-sm text-muted-foreground">
            ما نُشرت صورة السيارة
          </div>
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/10"
          aria-hidden
        />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
          <div className="flex items-center gap-1.5">
            <Badge variant={statusVariant} className={cn("min-h-6 px-2.5", isEndingSoon && "animate-pulse bg-amber-500 text-white")}>{isEndingSoon ? "ينتهي قريبًا" : statusLabel}</Badge>
            {favorite ? <Badge className="bg-white/90 text-slate-900"><Heart className="size-3 fill-current text-live" /> تتابعها</Badge> : null}
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={toggleCompare}
              aria-pressed={compared}
              aria-label={compared ? "إزالة من المقارنة" : "إضافة للمقارنة"}
              className={cn(
                "grid h-11 w-11 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/75 focus-visible:outline-none focus-visible:ring-2 sm:h-9 sm:w-9",
                compared && "bg-primary",
              )}
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void toggleFavorite()}
              aria-pressed={favorite}
              aria-label={
                favorite ? "إزالة من قائمة المتابعة" : "إضافة لقائمة المتابعة"
              }
              className={cn(
                "grid h-11 w-11 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/75 focus-visible:outline-none focus-visible:ring-2 sm:h-9 sm:w-9",
                favorite && "bg-live",
              )}
            >
              <Heart className={cn("h-4 w-4", favorite && "fill-current")} />
            </button>
          </div>
        </div>
        <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 text-[11px] font-bold text-white">
          <span className={cn("inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs tabular-nums shadow-sm backdrop-blur", isEnded ? "bg-slate-700/80 text-white/85" : "bg-black/70 text-white")}>
            <Clock3 className="h-3.5 w-3.5" /> {timeLabel}
          </span>
          {item.status !== "ended" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1.5 backdrop-blur">
              <Flame
                className={cn(
                  "h-3.5 w-3.5",
                  heat.level === "hot" && "text-orange-400",
                )}
              />{" "}
              {heat.label}
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <Link
          href={`/vehicles/${item.vehicleId}`}
          className="rounded-sm text-lg font-black tracking-tight hover:text-primary focus-visible:ring-2"
        >
          <h3 className="line-clamp-1">{localizeVehicleName(item.title)}</h3>
        </Link>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" />
            {item.city}
          </span>
          <span className="inline-flex items-center gap-1">
            <Gauge className="h-3.5 w-3.5" />
            ممشى {item.mileageKm.toLocaleString("ar-SA")} كم
          </span>
          <span className="inline-flex items-center gap-1">
            <Fuel className="h-3.5 w-3.5" />
            {item.fuel ? vehicleLabel(item.fuel) : "غير مذكور"}
          </span>
        </p>
        <div className="mt-3 flex min-h-8 flex-wrap gap-2">
          {hasInspectionReport ? <Badge variant="inspection"><FileCheck2 className="size-4 stroke-[2.5] text-emerald-700 dark:text-emerald-300" /> تقرير فحص متاح</Badge> : null}
          {isVerifiedSeller ? <Badge variant="verified"><ShieldCheck className="size-4 stroke-[2.5] text-blue-700 dark:text-blue-300" /> بائع موثّق</Badge> : null}
        </div>
        <div className="mt-4 grid grid-cols-[1.1fr_.9fr] gap-3 border-t pt-4">
          <div>
            <p className="text-[11px] text-muted-foreground">
              {displayStatus === "upcoming"
                ? "مزايدة البداية"
                : displayStatus === "ended"
                  ? "آخر مزايدة"
                  : "المزايدة الحالية"}
            </p>
            <p className="mt-0.5 text-lg font-black text-primary">
              {formatSar(
                displayStatus === "upcoming" ? item.startingBid : item.currentBid,
              )}
            </p>
          </div>
          <div className="text-end">
            <p className="text-[11px] text-muted-foreground">حركة المزاد</p>
            <p className="mt-0.5 text-sm font-bold">
              {item.bidCount.toLocaleString("ar-SA")} مزايدة
            </p>
            <p className="text-[11px] text-muted-foreground">
              {item.participantCount.toLocaleString("ar-SA")} مزايد
            </p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button asChild variant="outline" size="sm" className="h-11 rounded-xl">
            <Link href={`/vehicles/${item.vehicleId}`}>شوف السيارة</Link>
          </Button>
          <Button asChild size="sm" variant={isEnded ? "secondary" : "default"} className="h-11 rounded-xl">
            <Link
              href={
                item.id.startsWith("vehicle-")
                  ? `/vehicles/${item.vehicleId}`
                  : `/auctions/${item.id}`
              }
            >
              <Gavel />{" "}
              {displayStatus === "live"
                ? "ادخل المزاد"
                : displayStatus === "ended"
                  ? "شوف النتيجة"
                  : "شوف الموعد"}
            </Link>
          </Button>
        </div>
        <p
          className={cn(
            "mt-2 min-h-5 text-xs",
            feedback?.tone === "error"
              ? "text-destructive"
              : "text-emerald-700",
          )}
          role="status"
          aria-live="polite"
        >
          {feedback?.message}
        </p>
      </div>
    </article>
  );
}
