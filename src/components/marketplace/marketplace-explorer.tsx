"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Bookmark,
  ChevronDown,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import type {
  MarketplaceFilters,
  MarketplaceItem,
  MarketplaceResult,
} from "@/domain/marketplace";
import {
  MARKETPLACE_STORAGE,
  pushRecent,
  readSavedFilters,
  readStoredList,
  saveMarketplaceFilter,
  type SavedMarketplaceFilter,
} from "@/lib/marketplace-storage";
import {
  MAKE_OPTIONS,
  BODY_TYPE_OPTIONS,
  CONDITION_OPTIONS,
  FUEL_OPTIONS,
  SAUDI_CITIES,
  TRANSMISSION_OPTIONS,
  yearOptions,
} from "@/lib/vehicle-constants";
import { localizeVehicleName, vehicleLabel } from "@/lib/vehicle-labels";
import { MarketplaceCard } from "@/components/marketplace/marketplace-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

function filtersToParams(filters: MarketplaceFilters, page = filters.page) {
  const params = new URLSearchParams();
  const entries: Array<[string, string | number | undefined]> = [
    ["q", filters.query],
    ["make", filters.make],
    ["model", filters.model],
    ["yearFrom", filters.yearFrom],
    ["yearTo", filters.yearTo],
    ["priceFrom", filters.priceFrom],
    ["priceTo", filters.priceTo],
    ["city", filters.city],
    ["condition", filters.condition],
    ["fuel", filters.fuel],
    ["transmission", filters.transmission],
    ["bodyType", filters.bodyType],
    ["mileageMax", filters.mileageMax],
    ["status", filters.status === "all" ? "" : filters.status],
    ["sort", filters.sort],
    ["page", page],
    ["pageSize", filters.pageSize],
  ];
  for (const [key, value] of entries)
    if (value !== undefined && value !== "" && value !== 0)
      params.set(key, String(value));
  return params;
}

function SelectField({
  name,
  label,
  value,
  children,
}: {
  name: string;
  label: string;
  value?: string | number;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1.5 text-xs font-bold text-muted-foreground">
      <span>{label}</span>
      <select
        name={name}
        defaultValue={value ?? ""}
        className="h-11 rounded-lg border bg-card px-3 text-sm text-foreground shadow-sm focus-visible:ring-2 focus-visible:ring-ring"
      >
        {children}
      </select>
    </label>
  );
}

export function MarketplaceExplorer({
  initial,
  filters,
  availableItems,
  initialError = false,
}: {
  initial: MarketplaceResult;
  filters: MarketplaceFilters;
  availableItems: MarketplaceItem[];
  initialError?: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initial.items);
  const [page, setPage] = useState(initial.page);
  const [hasMore, setHasMore] = useState(initial.hasMore);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [feedback, setFeedback] = useState<{
    message: string;
    tone: "success" | "error";
  } | null>(null);
  const [saved, setSaved] = useState<SavedMarketplaceFilter[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const sentinel = useRef<HTMLDivElement>(null);
  const models = useMemo(
    () =>
      [
        ...new Set(
          availableItems
            .filter((item) => !filters.make || item.make === filters.make)
            .map((item) => item.model),
        ),
      ].sort(),
    [availableItems, filters.make],
  );

  useEffect(() => {
    setItems(initial.items);
    setPage(initial.page);
    setHasMore(initial.hasMore);
  }, [initial]);
  useEffect(() => {
    setSaved(readSavedFilters());
    setRecentSearches(readStoredList(MARKETPLACE_STORAGE.recentSearches));
  }, []);

  async function loadMore() {
    if (loading || !hasMore) return;
    setLoading(true);
    setLoadError(false);
    try {
      const nextPage = page + 1;
      const response = await fetch(
        `/api/marketplace/auctions?${filtersToParams(filters, nextPage)}`,
      );
      if (!response.ok) throw new Error("load_failed");
      const result = (await response.json()) as MarketplaceResult;
      setItems((current) => [
        ...current,
        ...result.items.filter(
          (entry) => !current.some((item) => item.id === entry.id),
        ),
      ]);
      setPage(nextPage);
      setHasMore(result.hasMore);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!sentinel.current || !hasMore || loadError) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { rootMargin: "280px" },
    );
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  });

  function applySaved(entry: SavedMarketplaceFilter) {
    router.push(`/auctions?${filtersToParams(entry.filters, 1)}`);
  }
  function rememberSearch(event: React.FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const query = String(data.get("q") ?? "").trim();
    if (query) pushRecent(MARKETPLACE_STORAGE.recentSearches, query);
  }

  return (
    <>
      <nav
        aria-label="تصفية سريعة حسب حالة المزاد"
        className="mb-5 flex snap-x gap-2 overflow-x-auto pb-1"
      >
        {[
          ["all", "كل السيارات"],
          ["live", "مزادات مباشرة"],
          ["upcoming", "مزادات قادمة"],
          ["ended", "انتهت"],
        ].map(([value, label]) => (
          <Link
            key={value}
            href={value === "all" ? "/auctions" : `/auctions?status=${value}`}
            className={`min-h-11 shrink-0 rounded-full border px-4 py-2.5 text-sm font-bold transition ${filters.status === value ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/30 hover:text-primary"}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <details className="group rounded-2xl border bg-card shadow-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between p-4 font-black">
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-primary" /> حدد
                السيارة اللي تناسبك
              </span>
              <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
            </summary>
            <form
              method="get"
              onSubmit={rememberSearch}
              className="grid gap-3 border-t p-4"
            >
              <label className="grid gap-1.5 text-xs font-bold text-muted-foreground">
                <span>البحث</span>
                <div className="relative">
                  <Search className="absolute start-3 top-3.5 h-4 w-4" />
                  <Input
                    name="q"
                    defaultValue={filters.query}
                    list="market-suggestions"
                    className="ps-9"
                    placeholder="الماركة، الموديل، المدينة…"
                  />
                </div>
              </label>
              <datalist id="market-suggestions">
                {[...new Set([...recentSearches, ...initial.suggestions])].map(
                  (value) => (
                    <option value={value} key={value}>{localizeVehicleName(value)}</option>
                  ),
                )}
              </datalist>
              {recentSearches.length > 0 && (
                <div
                  className="flex flex-wrap gap-1.5"
                  aria-label="عمليات البحث الأخيرة"
                >
                  {recentSearches.slice(0, 4).map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() =>
                        router.push(`/auctions?q=${encodeURIComponent(value)}`)
                      }
                      className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold text-muted-foreground hover:text-foreground"
                    >
                    {localizeVehicleName(value)}
                    </button>
                  ))}
                </div>
              )}
              <SelectField name="make" label="الماركة" value={filters.make}>
                <option value="">الكل</option>
                {MAKE_OPTIONS.map((value) => (
                  <option key={value} value={value}>{localizeVehicleName(value)}</option>
                ))}
              </SelectField>
              <SelectField name="model" label="الموديل" value={filters.model}>
                <option value="">الكل</option>
                {models.map((value) => (
                  <option key={value} value={value}>{localizeVehicleName(value)}</option>
                ))}
              </SelectField>
              <div className="grid grid-cols-2 gap-2">
                <SelectField
                  name="yearFrom"
                  label="السنة من"
                  value={filters.yearFrom}
                >
                  <option value="">الكل</option>
                  {yearOptions(2000).map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </SelectField>
                <SelectField name="yearTo" label="إلى" value={filters.yearTo}>
                  <option value="">الكل</option>
                  {yearOptions(2000).map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </SelectField>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="grid gap-1.5 text-xs font-bold text-muted-foreground">
                  السعر من
                  <Input
                    name="priceFrom"
                    type="number"
                    min="0"
                    defaultValue={filters.priceFrom}
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-bold text-muted-foreground">
                  إلى
                  <Input
                    name="priceTo"
                    type="number"
                    min="0"
                    defaultValue={filters.priceTo}
                  />
                </label>
              </div>
              <SelectField name="city" label="المدينة" value={filters.city}>
                <option value="">كل المدن</option>
                {SAUDI_CITIES.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </SelectField>
              <SelectField
                name="condition"
                label="الحالة"
                value={filters.condition}
              >
                <option value="">الكل</option>
                {CONDITION_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {vehicleLabel(value)}
                  </option>
                ))}
              </SelectField>
              <SelectField name="fuel" label="الوقود" value={filters.fuel}>
                <option value="">الكل</option>
                {FUEL_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {vehicleLabel(value)}
                  </option>
                ))}
              </SelectField>
              <SelectField
                name="transmission"
                label="ناقل الحركة"
                value={filters.transmission}
              >
                <option value="">الكل</option>
                {TRANSMISSION_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {vehicleLabel(value)}
                  </option>
                ))}
              </SelectField>
              <SelectField
                name="bodyType"
                label="نوع الهيكل"
                value={filters.bodyType}
              >
                <option value="">الكل</option>
                {BODY_TYPE_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {vehicleLabel(value)}
                  </option>
                ))}
              </SelectField>
              <label className="grid gap-1.5 text-xs font-bold text-muted-foreground">
                أقصى ممشى
                <Input
                  name="mileageMax"
                  type="number"
                  min="0"
                  step="10000"
                  defaultValue={filters.mileageMax}
                  placeholder="مثال: 100000"
                />
              </label>
              <SelectField
                name="status"
                label="حالة المزاد"
                value={filters.status}
              >
                <option value="all">الكل</option>
                <option value="live">مزاد مباشر</option>
                <option value="upcoming">مزاد قادم</option>
                <option value="paused">المزاد متوقف</option>
                <option value="ended">انتهى</option>
              </SelectField>
              <input type="hidden" name="sort" value={filters.sort} />
              <Button type="submit">
                <Filter /> اعرض السيارات
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-11 sm:h-9"
                  onClick={() => {
                    try {
                      const entry = saveMarketplaceFilter(filters);
                      setSaved((current) => [entry, ...current]);
                      setFeedback({
                        message: "حفظنا لك خيارات البحث.",
                        tone: "success",
                      });
                    } catch {
                      setFeedback({
                        message: "ما قدرنا نحفظ البحث. جرّب مرة ثانية.",
                        tone: "error",
                      });
                    }
                  }}
                >
                  <Bookmark /> احفظ البحث
                </Button>
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="h-11 sm:h-9"
                >
                  <Link href="/auctions">
                    <RotateCcw /> ابدأ من جديد
                  </Link>
                </Button>
              </div>
              <p
                className={`min-h-5 text-xs ${feedback?.tone === "error" ? "text-destructive" : "text-emerald-700"}`}
                role="status"
                aria-live="polite"
              >
                {feedback?.message}
              </p>
            </form>
          </details>
          <div className="mt-3 rounded-2xl border bg-card p-4">
            <p className="mb-2 text-xs font-black text-muted-foreground">
              عمليات البحث المحفوظة
            </p>
            {saved.length > 0 ? (
              <div className="grid gap-1">
                {saved.slice(0, 4).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => applySaved(entry)}
                    className="min-h-11 truncate rounded-lg px-2 py-2 text-start text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2"
                  >
                    {entry.name}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs leading-5 text-muted-foreground">
                ما حفظت بحث إلى الآن. حدد اللي يناسبك ثم اختر «احفظ البحث».
              </p>
            )}
          </div>
        </aside>
        <section aria-labelledby="market-results-title">
          <div className="mb-4 flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="market-results-title" className="font-black">
                {initial.total.toLocaleString("ar-SA")} سيارة أمامك
              </h2>
              <p className="text-xs text-muted-foreground">
                رتّبها بالطريقة اللي تساعدك تختار
              </p>
            </div>
            <form method="get" className="flex items-center gap-2">
              {Array.from(filtersToParams(filters))
                .filter(([key]) => !["sort", "page"].includes(key))
                .map(([key, value]) => (
                  <input key={key} type="hidden" name={key} value={value} />
                ))}
              <label className="sr-only" htmlFor="market-sort">
                ترتيب السيارات
              </label>
              <select
                id="market-sort"
                name="sort"
                defaultValue={filters.sort}
                onChange={(event) => event.currentTarget.form?.requestSubmit()}
                className="h-10 rounded-lg border bg-card px-3 text-sm font-bold"
              >
                <option value="ending-soon">الأقرب انتهاءً</option>
                <option value="newest">الأحدث نزولًا</option>
                <option value="price-low">المزايدة الحالية: الأقل</option>
                <option value="price-high">المزايدة الحالية: الأعلى</option>
                <option value="most-active">الأكثر حركة</option>
              </select>
            </form>
          </div>
          {items.length ? (
            <>
              <div
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
                aria-busy={loading}
              >
                {items.map((item) => (
                  <MarketplaceCard key={item.id} item={item} />
                ))}
              </div>
              {loading && (
                <div
                  className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
                  aria-label="جاري تحميل سيارات إضافية"
                >
                  {[0, 1, 2].map((value) => (
                    <div
                      key={value}
                      className="overflow-hidden rounded-2xl border bg-card"
                    >
                      <Skeleton className="aspect-[4/3] w-full rounded-none" />
                      <div className="space-y-3 p-4">
                        <Skeleton className="h-5 w-3/4" />
                        <Skeleton className="h-4 w-1/2" />
                        <Skeleton className="h-10 w-full" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div
                ref={sentinel}
                className="mt-6 flex min-h-16 items-center justify-center"
              >
                {loadError ? (
                  <div className="text-center" role="alert">
                    <p className="text-sm text-muted-foreground">
                      ما قدرنا نعرض سيارات إضافية الآن.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      className="mt-3"
                      onClick={() => void loadMore()}
                    >
                      حاول مرة ثانية
                    </Button>
                  </div>
                ) : hasMore ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={loading}
                    onClick={() => void loadMore()}
                  >
                    {loading ? "جاري التحميل…" : "عرض سيارات أكثر"}
                  </Button>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    هذه كل النتائج المتاحة حاليًا
                  </p>
                )}
              </div>
            </>
          ) : initialError ? (
            <div
              className="grid min-h-80 place-items-center rounded-2xl border border-dashed bg-muted/20 p-8 text-center"
              role="alert"
            >
              <div>
                <Search className="mx-auto h-10 w-10 text-muted-foreground" />
                <h3 className="mt-3 font-black">تعذر عرض المزادات الآن</h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  تحقق من اتصالك، ثم حاول تحديث النتائج.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4"
                  onClick={() => router.refresh()}
                >
                  تحديث النتائج
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid min-h-80 place-items-center rounded-2xl border border-dashed bg-muted/20 p-8 text-center">
              <div>
                <Search className="mx-auto h-10 w-10 text-muted-foreground" />
                <h3 className="mt-3 font-black">
                  ما لقينا سيارات بهذه المواصفات
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  وسّع نطاق السعر أو احذف بعض خيارات البحث، وجرّب مرة ثانية.
                </p>
                <Button asChild variant="outline" className="mt-4">
                  <Link href="/auctions">عرض كل المزادات</Link>
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
