"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeftRight, Plus, Trash2 } from "lucide-react";
import type { MarketplaceItem } from "@/domain/marketplace";
import {
  MARKETPLACE_STORAGE,
  readStoredList,
  writeStoredList,
} from "@/lib/marketplace-storage";
import { formatSar } from "@/lib/format";
import { localizeVehicleName, vehicleLabel } from "@/lib/vehicle-labels";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";

export function ComparisonWorkspace() {
  const [items, setItems] = useState<MarketplaceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [unavailableCount, setUnavailableCount] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const ids = readStoredList(MARKETPLACE_STORAGE.compare).slice(0, 4);
    let active = true;
    setLoading(true);
    setError(false);
    void Promise.all(
      ids.map(async (id) => {
        try {
          const response = await fetch(`/api/marketplace/vehicles/${id}`);
          return {
            item: response.ok
              ? ((await response.json()) as MarketplaceItem)
              : null,
            failed: !response.ok && response.status !== 404,
          };
        } catch {
          return { item: null, failed: true };
        }
      }),
    )
      .then((values) => {
        if (!active) return;
        const available = values
          .map((value) => value.item)
          .filter((value): value is MarketplaceItem => Boolean(value));
        setItems(available);
        setUnavailableCount(ids.length - available.length);
        setError(
          ids.length > 0 &&
            available.length === 0 &&
            values.some((value) => value.failed),
        );
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retry]);
  function remove(id: string) {
    const next = items.filter((item) => item.vehicleId !== id);
    setItems(next);
    writeStoredList(
      MARKETPLACE_STORAGE.compare,
      next.map((item) => item.vehicleId),
      4,
    );
    setFeedback("تمت إزالة السيارة من المقارنة.");
  }
  if (loading)
    return (
      <div
        className="overflow-hidden rounded-2xl border bg-card"
        aria-label="جاري تجهيز المقارنة"
      >
        <div className="grid grid-cols-[10rem_repeat(2,minmax(14rem,1fr))] gap-px bg-border p-px">
          {Array.from({ length: 9 }, (_, value) => (
            <Skeleton key={value} className="h-14 rounded-none" />
          ))}
        </div>
      </div>
    );
  if (error)
    return (
      <EmptyState
        icon={<ArrowLeftRight className="h-8 w-8" />}
        title="ما قدرنا نجهز المقارنة"
        description="اختياراتك محفوظة. تأكد من اتصالك وجرّب مرة ثانية."
        className="min-h-72"
        role="alert"
      >
        <Button
          type="button"
          variant="outline"
          onClick={() => setRetry((value) => value + 1)}
        >
          جرّب مرة ثانية
        </Button>
      </EmptyState>
    );
  if (!items.length)
    return (
      <EmptyState
        icon={<ArrowLeftRight className="h-8 w-8" />}
        title={
          unavailableCount
            ? "السيارات المختارة لم تعد معروضة"
            : "اختر سيارتين للمقارنة"
        }
        description={
          unavailableCount
            ? "قد تكون المزادات انتهت أو توقف العرض. اختر سيارات معروضة وابدأ من جديد."
            : "اضغط على زر المقارنة في بطاقة السيارة، ثم أضف سيارة ثانية وشوف الفروقات."
        }
        className="min-h-72"
      >
        <Button asChild>
          <Link href="/auctions">
            <Plus /> شوف المزادات
          </Link>
        </Button>
      </EmptyState>
    );
  const rows: Array<[string, (item: MarketplaceItem) => React.ReactNode]> = [
    ["المزايدة الحالية", (item) => formatSar(item.currentBid)],
    ["السنة", (item) => item.year],
    ["الممشى", (item) => `${item.mileageKm.toLocaleString("ar-SA")} كم`],
    ["الحالة", (item) => vehicleLabel(item.condition)],
    ["الوقود", (item) => vehicleLabel(item.fuel)],
    ["ناقل الحركة", (item) => vehicleLabel(item.transmission)],
    ["الهيكل", (item) => vehicleLabel(item.bodyType)],
    [
      "المحرك",
      (item) =>
        item.engineSize ? `${item.engineSize} ${item.engineSizeUnit}` : "—",
    ],
    [
      "القوة",
      (item) => (item.enginePowerHp ? `${item.enginePowerHp} حصان` : "—"),
    ],
    ["عدد المزايدات", (item) => item.bidCount],
    ["عدد المزايدين", (item) => item.participantCount],
  ];
  return (
    <div>
      {feedback && (
        <p
          className="mb-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"
          role="status"
          aria-live="polite"
        >
          {feedback}
        </p>
      )}
      {unavailableCount > 0 && (
        <p className="mb-3 rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
          بعض السيارات المختارة لم تعد معروضة، لذلك أظهرنا المتاح فقط.
        </p>
      )}
      <p className="mb-2 text-xs text-muted-foreground sm:hidden">
        اسحب الجدول يمينًا أو يسارًا لرؤية بقية المقارنة.
      </p>
      <div
        className="overflow-x-auto overscroll-x-contain rounded-2xl border bg-card focus-visible:outline-none focus-visible:ring-2"
        tabIndex={0}
        role="region"
        aria-label="جدول مقارنة السيارات، يمكن تمريره أفقيًا"
      >
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <caption className="sr-only">مقارنة السيارات المختارة</caption>
          <thead>
            <tr>
              <th className="w-40 border-b p-4 text-start text-muted-foreground">
                المعيار
              </th>
              {items.map((item) => (
                <th
                  key={item.vehicleId}
                  className="min-w-56 border-b border-s p-3 align-top"
                >
                  <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-muted">
                    {item.imageUrl ? (
                      <Image
                        src={item.imageUrl}
                        alt={localizeVehicleName(item.title)}
                        fill
                        className="object-cover"
                        sizes="240px"
                      />
                    ) : (
                      <div className="grid h-full place-items-center text-xs text-muted-foreground">
                        لم تُنشر صورة
                      </div>
                    )}
                  </div>
                  <Link
                    href={`/vehicles/${item.vehicleId}`}
                    className="mt-3 block rounded-sm text-start font-black hover:text-primary focus-visible:outline-none focus-visible:ring-2"
                  >
                    {localizeVehicleName(item.title)}
                  </Link>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="mt-2 h-11 w-full text-destructive sm:h-9"
                    onClick={() => remove(item.vehicleId)}
                  >
                    <Trash2 /> إزالة
                  </Button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, render]) => (
              <tr key={label} className="odd:bg-muted/25">
                <th
                  scope="row"
                  className="p-4 text-start font-bold text-muted-foreground"
                >
                  {label}
                </th>
                {items.map((item) => (
                  <td key={item.vehicleId} className="border-s p-4 font-bold">
                    {render(item)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
