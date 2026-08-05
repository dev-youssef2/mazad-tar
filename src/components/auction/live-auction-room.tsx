"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Clock3,
  Gavel,
  ShieldCheck,
  Users,
  Eye,
  Info,
  MapPin,
  UserRound,
  Crown,
  CalendarDays,
  Car,
  ChevronLeft,
  ChevronRight,
  Expand,
  Fuel,
  Gauge,
  Settings2,
  Star,
  X,
  Activity,
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Download,
  FileText,
  Globe2,
  ImageIcon,
  LoaderCircle,
  KeyRound,
  Palette,
  Paintbrush,
  Play,
  Wrench,
  Zap,
  Wind,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { AuctionRoom } from "@/domain/auction-room";
import { createClientOptional } from "@/lib/supabase/client";
import { bidService } from "@/services/bid-service";
import { participationService } from "@/services/participation-service";
import { realtimeService } from "@/services/realtime-service";
import { sellerDecisionService } from "@/services/seller-decision-service";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { vehicleLabel } from "@/lib/vehicle-labels";

function sar(value: number) {
  return `${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(value)} ر.س`;
}

function numberEn(value: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

function dateTimeEn(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

function secondsAgo(value?: string) {
  if (!value) return "لا توجد مزايدات بعد";
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return `منذ ${numberEn(seconds)} ثانية`;
  return `منذ ${numberEn(Math.floor(seconds / 60))} دقيقة`;
}

function maskBidder(label?: string | null) {
  if (!label) return "لا يوجد بعد";
  if (label === "مزايدتك") return label;
  const clean = label.replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
  return clean.includes("••") ? clean : `${clean.slice(0, 3)}•••${clean.slice(-2)}`;
}

function duration(ms: number) {
  if (ms <= 0) return "00:00:00";
  const total = Math.floor(ms / 1000);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${days ? `${days}ي ` : ""}${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function inspectionLabel(field: string, value?: string | null) {
  if (!value || value === "unknown") return "لم يُنشر";
  if (field === "الحوادث") return value === "none" ? "لا يوجد" : value === "minor" ? "حادث بسيط" : value === "major" ? "حادث جسيم" : vehicleLabel(value);
  if (field === "الطلاء") return value === "original" ? "طلاء وكالة" : value === "partial" ? "رش جزئي" : vehicleLabel(value);
  if (["الهيكل", "الشاص", "المحرك", "القير"].includes(field)) {
    if (["original", "excellent", "good"].includes(value)) return "سليم";
    if (value === "fair") return "بحالة مقبولة";
    if (value === "needs_work") return "يحتاج فحصًا";
  }
  return vehicleLabel(value);
}

function getSummaryTone(value: string) {
  const normalized = value.toLowerCase();
  if (
    ["ممتاز", "جيد جدًا", "أصلي", "لا يوجد", "سليم", "excellent", "original", "none"].some((entry) => normalized.includes(entry.toLowerCase()))
  ) {
    return "text-emerald-700";
  }
  if (["يحتاج", "صيانة", "جزئي", "minor", "partial", "fair"].some((entry) => normalized.includes(entry.toLowerCase()))) {
    return "text-amber-700";
  }
  return "text-rose-700";
}

type ShowcaseRole = "visitor" | "bidder" | "highest" | "seller";
type MediaCategory = "exterior" | "interior" | "engine" | "report" | "video";

export function LiveAuctionRoom({
  initialRoom,
  isDemo = false,
  showcase = false,
}: {
  initialRoom: AuctionRoom;
  isDemo?: boolean;
  showcase?: boolean;
}) {
  const { user, loading } = useAuth();
  const [room, setRoom] = useState(initialRoom);
  const [amount, setAmount] = useState(
    initialRoom.session.current_bid + initialRoom.session.min_increment,
  );
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [successFlash, setSuccessFlash] = useState(false);
  const [showcaseRole, setShowcaseRole] = useState<ShowcaseRole>("visitor");
  const [bidModalOpen, setBidModalOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [activeMedia, setActiveMedia] = useState(0);
  const [galleryZoom, setGalleryZoom] = useState(false);
  const [mediaCategory, setMediaCategory] = useState<MediaCategory>("exterior");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [priceChanged, setPriceChanged] = useState(false);
  const [showMiniActionBar, setShowMiniActionBar] = useState(false);
  const client = useMemo(() => createClientOptional(), []);

  useEffect(() => {
    setPriceChanged(true);
    const timer = window.setTimeout(() => setPriceChanged(false), 700);
    return () => window.clearTimeout(timer);
  }, [room.session.current_bid]);

  useEffect(() => {
    if (!bidModalOpen) return;
    if (isDemo) setTermsAccepted(false);
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setBidModalOpen(false); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [bidModalOpen, isDemo]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 3200);
    return () => window.clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(""), 4800);
    return () => window.clearTimeout(timer);
  }, [error]);

  useEffect(() => {
    if (!successFlash) return;
    const timer = window.setTimeout(() => setSuccessFlash(false), 1400);
    return () => window.clearTimeout(timer);
  }, [successFlash]);

  useEffect(() => {
    const onScroll = () => setShowMiniActionBar(window.scrollY > 420);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!galleryOpen) return;
    const navigate = (event: KeyboardEvent) => {
      if (event.key === "Escape") setGalleryOpen(false);
      if (event.key === "ArrowLeft") setActiveMedia((current) => (current + 1) % room.media.length);
      if (event.key === "ArrowRight") setActiveMedia((current) => (current - 1 + room.media.length) % room.media.length);
    };
    document.addEventListener("keydown", navigate);
    return () => document.removeEventListener("keydown", navigate);
  }, [galleryOpen, room.media.length]);
  const serverOffset = useMemo(
    () => new Date(room.session.server_time).getTime() - Date.now(),
    [room.session.server_time],
  );
  const nextMinimum = room.session.current_bid + room.session.min_increment;
  const orderedBids = useMemo(
    () =>
      [...room.bids].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      ),
    [room.bids],
  );
  const latestBid = orderedBids[0];
  const previousBid = orderedBids[1];
  const myLatestBid = orderedBids.find((bid) => bid.is_mine);
  const lastIncrease = latestBid
    ? Math.max(0, latestBid.amount - (previousBid?.amount ?? room.session.starting_bid))
    : 0;

  const refresh = useCallback(async () => {
    if (!client || isDemo) return;
    try {
      const next = await bidService.getRoom(client, room.session.id);
      setRoom(next);
      setAmount((current) =>
        Math.max(
          current,
          next.session.current_bid + next.session.min_increment,
        ),
      );
    } catch {
      // Keep the last authoritative snapshot during transient network failures.
    }
  }, [client, isDemo, room.session.id]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!client || isDemo) return;
    const channel = realtimeService.subscribeAuctionSession(
      client,
      room.session.id,
      () => void refresh(),
    );
    return () => {
      void realtimeService.unsubscribe(channel);
    };
  }, [client, isDemo, refresh, room.session.id]);

  async function join() {
    if (!client || !user) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await participationService.joinSession(client, room.session.id);
      setMessage("✅ تم حجز العربون بنجاح، ويمكنك المزايدة الآن.");
      await refresh();
    } catch {
      setError("ما قدرنا ندخلك المزاد. تأكد من رصيد العربون وجرّب مرة ثانية.");
    } finally {
      setBusy(false);
    }
  }

  async function placeBid() {
    if (!client) return false;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await bidService.placeBid(client, room.session.id, amount);
      const isLeading = amount >= room.session.current_bid + room.session.min_increment;
      setMessage(
        isLeading ? "✅ أصبحت صاحب أعلى مزايدة." : "✅ تمت مزايدتك بنجاح.",
      );
      setSuccessFlash(true);
      await refresh();
      return true;
    } catch {
      setError(
        "تعذر تسجيل مزايدتك. راجع الحد الأدنى للمزايدة التالية وجرّب مرة ثانية.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function sellerDecision(decision: "accepted" | "rejected") {
    if (!client) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await sellerDecisionService.decide(client, room.session.id, decision);
      setMessage(
        decision === "accepted"
          ? "✅ تم قبول السعر النهائي بنجاح."
          : "✅ تم رفض السعر النهائي بنجاح.",
      );
      await refresh();
    } catch {
      setError("ما قدرنا نسجل القرار الآن. حاول مرة ثانية بعد قليل.");
    } finally {
      setBusy(false);
    }
  }

  function selectShowcaseRole(role: ShowcaseRole) {
    if (!isDemo || !showcase) return;
    setShowcaseRole(role);
    setMessage("");
    setError("");
    setRoom((current) => ({
      ...current,
      viewer: {
        is_seller: role === "seller",
        is_highest_bidder: role === "highest",
      },
      participation:
        role === "bidder" || role === "highest"
          ? {
              id: "showcase-participation",
              status: "reserved",
              reserved_amount: current.session.reservation_amount,
            }
          : null,
      bids: current.bids.map((bid) => ({
        ...bid,
        is_mine: role === "highest" && bid.id === current.bids[0]?.id,
      })),
    }));
    setAmount((current) =>
      Math.max(current, room.session.current_bid + room.session.min_increment),
    );
  }

  function placeShowcaseBid() {
    if (
      !showcase ||
      !isDemo ||
      showcaseRole !== "bidder" ||
      amount < nextMinimum
    )
      return;
    const createdAt = new Date().toISOString();
    setRoom((current) => ({
      ...current,
      session: {
        ...current.session,
        current_bid: amount,
        bid_count: current.session.bid_count + 1,
        highest_bidder_id: "showcase-bidder",
        highest_bidder_label: "مزايدتك",
        reserve_met: true,
      },
      viewer: { is_seller: false, is_highest_bidder: true },
      bids: [
        {
          id: `showcase-bid-${createdAt}`,
          amount,
          created_at: createdAt,
          bidder_label: "مزايدتك",
          is_mine: true,
        },
        ...current.bids.map((bid) => ({ ...bid, is_mine: false })),
      ],
    }));
    setShowcaseRole("highest");
    setMessage("✅ تمت معاينة المزايدة بنجاح.");
    setSuccessFlash(true);
    setAmount(amount + room.session.min_increment);
  }

  const target =
    room.session.status === "scheduled"
      ? room.session.starts_at
      : room.session.ends_at;
  const remaining = new Date(target).getTime() - (now + serverOffset);
  const remainingSeconds = Math.max(0, Math.floor(remaining / 1000));
  const timerUrgency = remainingSeconds <= 10 ? "critical" : remainingSeconds <= 30 ? "urgent" : remainingSeconds <= 60 ? "warning" : "normal";
  const watchingCount = room.session.participant_count + 12;
  const viewCount = room.session.participant_count * 17 + room.session.bid_count * 6 + 84;
  const canBid =
    room.session.status === "live" &&
    remaining > 0 &&
    Boolean(room.participation) &&
    !room.viewer.is_seller &&
    (!isDemo || showcase);
  const cover = room.media.find((item) => item.is_cover) ?? room.media[0];
  const categoryMedia = useMemo(() => {
    if (mediaCategory === "report" || mediaCategory === "video") return [];
    if (mediaCategory === "exterior") return room.media.filter((_, index) => index % 3 !== 2);
    if (mediaCategory === "interior") return room.media.filter((_, index) => index % 3 === 2);
    return room.media.slice(-1);
  }, [mediaCategory, room.media]);
  const activeMediaItem = room.media[activeMedia] ?? cover;
  const statusLabel =
    room.session.status === "live"
      ? "مزاد مباشر"
      : room.session.status === "scheduled"
        ? "يفتح قريب"
        : room.session.status === "paused"
          ? "موقوف مؤقتًا"
          : room.session.status === "waiting_seller_approval"
            ? "بانتظار اعتماد البيع"
            : room.session.status === "waiting_admin_price_approval"
              ? "بانتظار مراجعة السعر"
              : room.session.status === "waiting_initial_payment" ||
                  room.session.status === "waiting_remaining_payment"
                ? "بانتظار السداد"
                : room.session.status === "waiting_ownership_transfer"
                  ? "جاري نقل الملكية"
                  : room.session.status === "ready_for_delivery"
                    ? "جاهزة للتسليم"
                    : room.session.status === "completed"
                      ? "تم البيع"
                      : room.session.status === "auction_failed"
                        ? "لم يتم البيع"
                        : "المزاد ملغي";
  const isEnded = !["scheduled", "live", "paused"].includes(
    room.session.status,
  );
  const roomStateMessage =
    room.session.status === "live"
      ? "المزاد مفتوح الآن، والمزايدة تتحدث مباشرة."
      : room.session.status === "scheduled"
        ? "المزاد لم يبدأ. يظهر وقت الافتتاح أمامك."
        : room.session.status === "paused"
          ? "المزايدة متوقفة مؤقتًا، ولا يمكن تسجيل مزايدة جديدة."
          : room.session.status === "waiting_seller_approval"
            ? "أُغلق المزاد، والنتيجة بانتظار اعتماد العارض."
            : room.session.status === "waiting_admin_price_approval"
              ? "أُغلق المزاد، والسعر النهائي قيد المراجعة."
              : room.session.status === "waiting_initial_payment" ||
                  room.session.status === "waiting_remaining_payment"
                ? "تم اعتماد البيع، وتنتظر الصفقة إتمام السداد."
                : room.session.status === "waiting_ownership_transfer"
                  ? "اكتمل السداد، وتجري إجراءات نقل الملكية."
                  : room.session.status === "ready_for_delivery"
                    ? "اكتملت إجراءات الملكية، والسيارة جاهزة للتسليم."
                    : room.session.status === "completed"
                      ? "اكتملت عملية البيع ونقل الملكية."
                      : room.session.status === "auction_failed"
                        ? "أُغلق المزاد دون إتمام البيع."
                        : "أُلغي المزاد، ولا يمكن تسجيل مزايدات جديدة.";
  const viewerState = room.viewer.is_seller
    ? "أنت عارض هذه السيارة"
    : room.viewer.is_highest_bidder
      ? "مزايدتك هي الأعلى الآن"
      : myLatestBid
        ? "تم تجاوز مزايدتك الأخيرة"
        : room.participation
          ? "أنت مسجل في هذا المزاد"
          : "أنت تتابع المزاد";
  const auctionFacts: Array<{ icon: LucideIcon; label: string; value: string }> = [
    { icon: Gavel, label: "رقم المزاد", value: room.session.id.replace("demo-auction-", "MT-").toUpperCase() },
    { icon: Clock3, label: "بداية المزاد", value: dateTimeEn(room.session.starts_at) },
    { icon: Clock3, label: "نهاية المزاد", value: dateTimeEn(room.session.ends_at) },
    { icon: Activity, label: "أقل زيادة", value: sar(room.session.min_increment) },
    { icon: Eye, label: "المشاهدات", value: numberEn(viewCount) },
    { icon: Users, label: "المتابعون", value: numberEn(watchingCount) },
    { icon: UserRound, label: "المشاركون", value: numberEn(room.session.participant_count) },
  ];
  const extendedVehicleFacts: Array<{ icon: LucideIcon; label: string; value: string }> = [
    { icon: CalendarDays, label: "سنة الصنع", value: String(room.vehicle.year) },
    { icon: Gauge, label: "الممشى", value: `${numberEn(room.vehicle.mileage_km)} km` },
    { icon: MapPin, label: "المدينة", value: room.vehicle.city },
    { icon: Fuel, label: "الوقود", value: vehicleLabel(room.vehicle.fuel_type) },
    { icon: Settings2, label: "ناقل الحركة", value: vehicleLabel(room.vehicle.transmission) },
    { icon: Palette, label: "اللون", value: vehicleLabel(room.vehicle.exterior_color) },
    { icon: UserRound, label: "الملاك السابقون", value: isDemo ? "1" : "غير متاح" },
    { icon: Globe2, label: "بلد المنشأ", value: isDemo ? "اليابان" : vehicleLabel(room.vehicle.regional_specs) },
    { icon: KeyRound, label: "عدد المفاتيح", value: isDemo ? "2" : "غير متاح" },
    { icon: ShieldCheck, label: "حالة الضمان", value: isDemo ? "ضمان الوكيل ساري" : "راجع العارض" },
    { icon: CalendarDays, label: "دخول المزاد", value: dateTimeEn(room.session.starts_at) },
  ];
  const inspectionItems: Array<{ icon: LucideIcon; label: string; status: "ممتاز" | "جيد جدًا" | "جيد" | "يحتاج ملاحظة" }> = [
    { icon: Activity, label: "المحرك", status: room.vehicle.engine_status === "fair" ? "يحتاج ملاحظة" : "جيد جدًا" },
    { icon: Settings2, label: "ناقل الحركة", status: room.vehicle.gearbox_status === "fair" ? "جيد" : "ممتاز" },
    { icon: ShieldCheck, label: "الشاص", status: room.vehicle.chassis_status === "original" ? "ممتاز" : "جيد جدًا" },
    { icon: Car, label: "الهيكل", status: "جيد جدًا" },
    { icon: Paintbrush, label: "البودي", status: room.vehicle.paint_status === "partial" ? "جيد" : "ممتاز" },
    { icon: Palette, label: "الطلاء", status: room.vehicle.paint_status === "partial" ? "يحتاج ملاحظة" : "ممتاز" },
    { icon: Wrench, label: "التعليق", status: "جيد جدًا" },
    { icon: CircleDot, label: "الفرامل", status: room.vehicle.features.includes("abs") ? "ممتاز" : "جيد" },
    { icon: Zap, label: "الكهرباء", status: "جيد جدًا" },
    { icon: Wind, label: "التكييف", status: room.vehicle.features.some((feature) => ["climate_control", "dual_zone_ac", "rear_ac"].includes(feature)) ? "ممتاز" : "جيد" },
    { icon: ShieldCheck, label: "الوسائد الهوائية", status: room.vehicle.features.includes("airbags") ? "ممتاز" : "جيد" },
    { icon: CircleDot, label: "الإطارات", status: "جيد" },
  ];

  const inspectionReport = {
    company: isDemo ? "شركة فحص معتمدة" : "تقرير مرفوع من المالك",
    inspectedAt: isDemo ? "2026-07-18" : "غير متوفر",
    reportNumber: isDemo ? "REP-2026-0718-0142" : "غير متوفر",
    status: "معتمد",
    hasReport: isDemo,
    pages: isDemo ? 8 : undefined,
    images: isDemo ? 14 : undefined,
    updatedAt: isDemo ? "2026-07-18" : undefined,
  };

  const sellerFacts = [
    { label: "عضو منذ", value: isDemo ? "2021" : "غير متوفر" },
    { label: "المزادات السابقة", value: isDemo ? "184" : "غير متوفر" },
    { label: "إتمام الصفقات", value: isDemo ? "94%" : "غير متوفر" },
    { label: "آخر نشاط", value: isDemo ? "قبل 2 دقائق" : "غير متوفر" },
    { label: "التقييم", value: isDemo ? "4.8/5" : "غير متوفر" },
    { label: "حالة التحقق", value: isDemo ? "موثّق" : "قيد التحقق" },
  ];

  const similarVehicles = [
    { title: `${room.vehicle.make} ${room.vehicle.model}`, price: room.session.current_bid + 30000, city: room.vehicle.city, year: room.vehicle.year, mileage: room.vehicle.mileage_km },
    { title: `${room.vehicle.make} ${room.vehicle.model} Premium`, price: room.session.current_bid + 42000, city: room.vehicle.city, year: room.vehicle.year + 1, mileage: Math.max(10000, room.vehicle.mileage_km - 4000) },
    { title: `${room.vehicle.make} ${room.vehicle.model} Luxe`, price: room.session.current_bid + 24000, city: room.vehicle.city, year: room.vehicle.year, mileage: Math.max(15000, room.vehicle.mileage_km + 5000) },
    { title: `${room.vehicle.make} ${room.vehicle.model} Sport`, price: room.session.current_bid + 36000, city: room.vehicle.city, year: room.vehicle.year + 1, mileage: Math.max(12000, room.vehicle.mileage_km - 2000) },
  ];

  return (
    <div className={`space-y-4 ${showMiniActionBar ? "pt-16" : ""}`}>
      {showMiniActionBar && (
        <div className="fixed inset-x-0 top-0 z-[70] border-b border-primary/15 bg-background/95 px-3 py-2 shadow-[0_12px_30px_rgba(0,0,0,0.12)] backdrop-blur transition-transform duration-300">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-black text-primary">{isEnded ? "انتهى" : "مباشر"}</span>
              <span className="font-mono text-sm font-black sm:text-base" dir="ltr">{isEnded ? "00:00:00" : duration(remaining)}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="text-right">
                <p className="text-[10px] text-muted-foreground">السعر الحالي</p>
                <p className="text-sm font-black text-primary">{sar(room.session.current_bid)}</p>
              </div>
              <Button type="button" size="sm" className="auction-cta h-10 px-4 text-sm" onClick={() => { if (showcase && isDemo && showcaseRole === "visitor") selectShowcaseRole("bidder"); setBidModalOpen(true); }} disabled={isEnded || room.viewer.is_seller || room.viewer.is_highest_bidder || (!canBid && !(showcase && showcaseRole === "visitor"))}>
                <Gavel className="size-4" /> زايد الآن
              </Button>
            </div>
          </div>
        </div>
      )}
      {showcase && isDemo && (
        <div className="flex justify-start">
          <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">
            وضع المعاينة
          </Badge>
        </div>
      )}
      {isDemo && (
        <div className="brand-glass flex items-start gap-2 rounded-xl border border-primary/15 px-4 py-3 text-xs leading-5 text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p>
            <strong className="text-foreground">جولة تعريفية بالمزاد.</strong>{" "}
            يمكنك تجربة خطوات المزايدة بأمان؛ لن تُسجل أي مبالغ أو التزامات
            مالية.
          </p>
        </div>
      )}
      <section className="overflow-hidden rounded-3xl border border-primary/25 bg-card shadow-xl" aria-labelledby="auction-live-heading">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b bg-slate-950 px-4 py-3 text-xs text-white sm:px-6">
          <span className="inline-flex items-center gap-2 font-black"><span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-red-400 opacity-70"/><span className="relative inline-flex size-2.5 rounded-full bg-red-500"/></span>{isEnded ? "انتهى المزاد" : timerUrgency !== "normal" ? "ينتهي قريبًا" : statusLabel}</span>
          <span className="inline-flex items-center gap-1.5 text-white/75"><Users className="size-3.5"/> {numberEn(room.session.participant_count)} مشاركًا</span>
          <span className="inline-flex items-center gap-1.5 text-white/75"><Activity className="size-3.5"/> آخر مزايدة {secondsAgo(latestBid?.created_at)}</span>
          <span className="text-white/60">{dateTimeEn(room.session.ends_at)}</span>
          <span className="ms-auto rounded-full bg-white/10 px-2.5 py-1 text-white/80">{room.session.max_extensions > 0 ? "تمديد تلقائي" : "بدون تمديد"}</span>
        </div>
        <div className="surface-brand grid gap-4 p-4 text-white sm:p-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(280px,0.74fr)] lg:items-end">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="border-white/20 bg-white/10 text-white">{isEnded ? "النتيجة النهائية" : "المزايدة الحالية"}</Badge>
              <Badge variant="outline" className="border-white/15 bg-white/10 text-white/80">{room.session.status === "live" ? "مباشر" : isEnded ? "مكتمل" : "مجدول"}</Badge>
            </div>
            <div>
              <h1 id="auction-live-heading" className={`text-4xl font-black tracking-tight transition sm:text-5xl ${priceChanged ? "scale-[1.03] text-amber-200" : ""}`}>{sar(room.session.current_bid)}</h1>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-white/72">
                <span>آخر زيادة <strong className="text-white">{lastIncrease ? sar(lastIncrease) : "—"}</strong></span>
                <span>أعلى مزايد <strong className="text-white">{maskBidder(room.session.highest_bidder_label)}</strong></span>
                <span>آخر تحديث <strong className="text-white">{secondsAgo(latestBid?.created_at)}</strong></span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2">
                <p className="text-[11px] text-white/65">المشاركون</p>
                <p className="mt-1 font-black">{numberEn(room.session.participant_count)}</p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2">
                <p className="text-[11px] text-white/65">المزايدات</p>
                <p className="mt-1 font-black">{numberEn(room.session.bid_count)}</p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2">
                <p className="text-[11px] text-white/65">أقل مزايدة</p>
                <p className="mt-1 font-black">{sar(nextMinimum)}</p>
              </div>
            </div>
          </div>
          <div className="rounded-[1.5rem] border border-white/15 bg-slate-900/35 p-4 sm:p-5">
            <p className="text-xs text-white/70">{room.session.status === "scheduled" ? "يبدأ بعد" : "الوقت المتبقي"}</p>
            <p className={`mt-2 font-mono text-4xl font-black tabular-nums sm:text-5xl ${timerUrgency !== "normal" ? "text-red-200" : ""} ${timerUrgency === "urgent" ? "animate-pulse" : ""} ${timerUrgency === "critical" ? "auction-timer-shake" : ""}`} dir="ltr">{isEnded ? "00:00:00" : duration(remaining)}</p>
            <p className="mt-2 text-xs text-white/70">الحد الأدنى للمزايدة التالية <strong className="text-white">{sar(nextMinimum)}</strong></p>
            <Button type="button" variant="accent" size="lg" disabled={isEnded || room.viewer.is_seller || room.viewer.is_highest_bidder || (!canBid && !(showcase && showcaseRole === "visitor"))} className={`auction-cta mt-4 min-h-14 w-full text-lg focus-visible:ring-4 focus-visible:ring-white/60 ${timerUrgency === "urgent" || timerUrgency === "critical" ? "animate-pulse" : ""} ${successFlash ? "scale-[1.01] ring-2 ring-emerald-300" : ""}`} onClick={() => { if (showcase && isDemo && showcaseRole === "visitor") selectShowcaseRole("bidder"); setBidModalOpen(true); }}><Gavel/> {room.viewer.is_highest_bidder ? "مزايدتك هي الأعلى" : room.viewer.is_seller ? "العارض لا يمكنه المزايدة" : "زايد الآن"}</Button>
          </div>
        </div>
      </section>
      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(340px,.75fr)]">
        <div className="order-last space-y-4 lg:order-first">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="تصنيف معرض السيارة">
            {([
              ["exterior", "الصور الخارجية", ImageIcon],
              ["interior", "الصور الداخلية", Car],
              ["engine", "المحرك", Activity],
              ["report", "التقرير", FileText],
              ["video", "فيديو", Play],
            ] as const).map(([key,label,Icon])=><Button key={key} type="button" size="sm" variant={mediaCategory===key?"default":"outline"} className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] ${mediaCategory===key ? "shadow-sm" : ""}`} role="tab" aria-selected={mediaCategory===key} onClick={()=>{setMediaCategory(key);setGalleryZoom(false);const first=key==="exterior"?0:key==="interior"?2:Math.max(0,room.media.length-1);setActiveMedia(first);}}><Icon className="size-3.5"/>{label}</Button>)}
          </div>
          {mediaCategory === "report" || mediaCategory === "video" ? (
            <div className="grid aspect-[16/8] place-items-center rounded-[1.5rem] border border-dashed bg-muted/40 p-8 text-center shadow-sm"><div>{mediaCategory === "report" ? <FileText className="mx-auto size-10 text-primary"/> : <Play className="mx-auto size-10 text-primary"/>}<h2 className="mt-3 font-black">{mediaCategory === "report" ? "صور التقرير متاحة ضمن التقرير الكامل" : "لا يوجد فيديو منشور لهذه السيارة"}</h2><p className="mt-1 text-sm text-muted-foreground">{mediaCategory === "report" ? "يمكنك عرض تقرير السيارة أو طباعته بصيغة PDF أدناه." : "أكمل تصفح الصور الخارجية والداخلية عالية الجودة."}</p></div></div>
          ) : <button type="button" onClick={() => setGalleryOpen(true)} className="group relative block aspect-[16/9] w-full overflow-hidden rounded-[1.5rem] border bg-muted text-start shadow-xl focus-visible:outline-none focus-visible:ring-2" aria-label="فتح معرض صور السيارة">
            {activeMediaItem ? (
              <div
                className="h-full w-full bg-cover bg-center transition duration-700 group-hover:scale-[1.03]"
                style={{
                  backgroundImage: `url(${JSON.stringify(activeMediaItem.url).slice(1, -1)})`,
                }}
              />
            ) : (
              <div className="grid h-full place-items-center text-muted-foreground">
                ما نُشرت صور السيارة
              </div>
            )}
            <div
              className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/15"
              aria-hidden
            />
            <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
              <Badge
                variant={
                  room.session.status === "live"
                    ? "live"
                    : isEnded
                      ? "softEnded"
                      : "softUpcoming"
                }
              >
                {statusLabel}
              </Badge>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-2 text-xs font-bold text-white backdrop-blur"><Expand className="size-4"/> عرض الصور</span>
            </div>
            <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-7">
              <p className="flex items-center gap-1.5 text-xs font-bold text-white/70">
                <MapPin className="h-4 w-4" /> {room.vehicle.city} ·{" "}
                {numberEn(room.vehicle.mileage_km)} km
              </p>
              <h1 className="mt-2 text-2xl font-black sm:text-3xl">
                {room.vehicle.title}
              </h1>
            </div>
          </button>}
          {categoryMedia.length > 1 && mediaCategory !== "report" && mediaCategory !== "video" && (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {categoryMedia.map((media) => {
                const index = room.media.findIndex((item) => item.id === media.id);
                return (
                <button
                  key={media.id}
                  type="button"
                  onClick={() => { setActiveMedia(index); setGalleryOpen(true); }}
                  aria-label={`فتح الصورة ${index + 1}`}
                  className={`aspect-[4/3] rounded-lg border-2 bg-cover bg-center transition hover:-translate-y-0.5 ${activeMedia === index ? "border-primary shadow-md" : "border-transparent"}`}
                  style={{
                    backgroundImage: `url(${JSON.stringify(media.url).slice(1, -1)})`,
                  }}
                />
              );})}
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle>معلومات السيارة</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-4">
                {extendedVehicleFacts.map(({ icon: Icon, label, value }) => (
                  <div
                    key={String(label)}
                    className="auction-info-card rounded-xl border bg-card p-3 shadow-sm"
                  >
                    <Icon className="mb-3 size-4 text-primary" />
                    <p className="text-xs text-muted-foreground">{label}</p>
                    <p className="mt-1 font-bold">{value}</p>
                  </div>
                ))}
              </div>
              <p className="text-sm leading-7 text-muted-foreground">
                {room.vehicle.description_ar || room.vehicle.description_en}
              </p>
            </CardContent>
          </Card>

          <Card id="vehicle-inspection-report" className="scroll-mt-24 border-primary/15 shadow-sm">
            <CardHeader className="border-b bg-muted/30">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <ShieldCheck className="text-primary" /> تقرير الفحص المعتمد
                  </CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">عرض احترافي للتقرير المرفوع من مالك السيارة أو شركة فحص معتمدة.</p>
                </div>
                <Badge variant="success" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                  {inspectionReport.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {inspectionReport.hasReport ? (
                <>
                  <div className="grid gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div>
                      <p className="text-[11px] text-muted-foreground">اسم الشركة</p>
                      <p className="mt-1 font-black">{inspectionReport.company}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">تاريخ الفحص</p>
                      <p className="mt-1 font-black">{inspectionReport.inspectedAt}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">رقم التقرير</p>
                      <p className="mt-1 font-black">{inspectionReport.reportNumber}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">الحالة</p>
                      <p className="mt-1 font-black text-emerald-700">{inspectionReport.status}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline"><Eye className="size-4" /> عرض التقرير</Button>
                    <Button type="button"><Download className="size-4" /> تحميل PDF</Button>
                  </div>
                  <div className="grid gap-3 text-sm sm:grid-cols-3">
                    <div className="rounded-xl border bg-card p-3"><p className="text-[11px] text-muted-foreground">آخر تحديث</p><p className="mt-1 font-black">{inspectionReport.updatedAt}</p></div>
                    <div className="rounded-xl border bg-card p-3"><p className="text-[11px] text-muted-foreground">عدد الصفحات</p><p className="mt-1 font-black">{inspectionReport.pages}</p></div>
                    <div className="rounded-xl border bg-card p-3"><p className="text-[11px] text-muted-foreground">عدد الصور</p><p className="mt-1 font-black">{inspectionReport.images}</p></div>
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-dashed border-primary/20 bg-muted/30 p-8 text-center">
                  <FileText className="mx-auto size-10 text-primary" />
                  <h3 className="mt-3 font-black">لا يوجد تقرير فحص متاح حاليًا</h3>
                  <p className="mt-1 text-sm text-muted-foreground">سيظهر هنا التقرير المعتمد عندما يكون مرفوعًا من المالك أو شركة الفحص.</p>
                </div>
              )}
              <div className="rounded-xl border bg-card p-4">
                <p className="text-xs font-bold text-muted-foreground">ملخص الفحص</p>
                <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  {inspectionItems.map(({icon:Icon,label,status}) => <div key={label} className="auction-info-card flex items-center gap-3 rounded-xl border p-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Icon className="size-5"/></span><div><p className="text-xs text-muted-foreground">{label}</p><strong className={status==="يحتاج ملاحظة"?"text-amber-700":status==="ممتاز"?"text-emerald-700":"text-foreground"}>{status}</strong></div></div>)}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-5 md:grid-cols-2">
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="text-amber-600"/> ملخص الحالة</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">{[
              ["الحوادث", inspectionLabel("الحوادث", room.vehicle.accident_history)],
              ["الرش", room.vehicle.paint_status === "partial" ? "يوجد رش جزئي موضح بالتقرير" : "لا يوجد رش مسجل"],
              ["التعديلات", isDemo ? "لا توجد تعديلات مؤثرة" : "راجع التقرير"],
              ["ملاحظات مهمة", room.vehicle.engine_status === "fair" ? "يوصى بمراجعة ملاحظة المحرك" : "لا توجد ملاحظات جوهرية"],
            ].map(([label,value])=><div key={label} className="flex items-start justify-between gap-4 border-b pb-3 last:border-0 last:pb-0"><span className="text-muted-foreground">{label}</span><strong className={`text-left ${getSummaryTone(String(value))}`}>{value}</strong></div>)}</CardContent></Card>
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><FileText className="text-primary"/> تقرير السيارة</CardTitle></CardHeader><CardContent><p className="text-sm leading-6 text-muted-foreground">ملخص الفحص والصور والملاحظات الأساسية في تقرير واحد واضح.</p><div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2"><Button type="button" variant="outline" onClick={()=>document.getElementById("vehicle-inspection-report")?.scrollIntoView({behavior:"smooth"})}><Eye/> عرض التقرير</Button><Button type="button" onClick={()=>window.print()}><Download/> حفظ التقرير</Button></div><p className="mt-3 text-xs text-muted-foreground">نسخة جاهزة للطباعة والحفظ.</p></CardContent></Card>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs font-bold text-emerald-900 sm:grid-cols-4">{[[ShieldCheck,"تم التحقق من السيارة"],[FileText,"تقرير فحص متوفر"],[ImageIcon,"صور عالية الجودة"],[CheckCircle2,"بيانات موثقة"]].map(([Icon,label])=>{const TrustIcon=Icon as LucideIcon;return <span key={String(label)} className="flex items-center gap-2"><TrustIcon className="size-4 text-emerald-600"/>{String(label)}</span>})}</div>

          <Card className="border-primary/15 shadow-sm">
            <CardHeader>
              <CardTitle>بيانات العارض</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3 rounded-2xl border bg-muted/30 p-3">
                <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-lg font-black text-primary">{room.seller.display_name?.slice(0, 1) || "ع"}</span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-black">{room.seller.display_name || "اسم العارض غير منشور"}</p>
                    {isDemo ? <Badge variant="success"><ShieldCheck className="size-3"/> عارض موثوق</Badge> : null}
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Star className="size-3 fill-amber-400 text-amber-400"/> 4.8 من 5</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                {sellerFacts.map(({label,value}) => <div key={label} className="rounded-xl border bg-card/70 p-3"><span className="text-[11px] text-muted-foreground">{label}</span><strong className="mt-1 block">{value}</strong></div>)}
              </div>
            </CardContent>
          </Card>

          <Card><CardHeader><CardTitle>بيانات المزاد</CardTitle></CardHeader><CardContent><div className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">{auctionFacts.map(({icon: Icon,label,value}) => <div key={label} className="rounded-2xl border border-primary/10 bg-gradient-to-br from-primary/5 to-transparent p-4"><Icon className="size-4 text-primary"/><span className="mt-2 block text-[11px] text-muted-foreground">{label}</span><strong className="mt-1 block text-base">{value}</strong></div>)}</div></CardContent></Card>
        </div>

        <aside className="order-first min-w-0 space-y-5 lg:order-last lg:sticky lg:top-5 lg:self-start">
          <Card
            id="auction-action"
            className="scroll-mt-24 overflow-hidden border-primary/30 shadow-xl"
          >
              <div className="hidden rounded-2xl border border-primary/15 bg-primary/5 px-4 py-4 text-sm text-muted-foreground lg:block">
              <div className="flex items-center justify-between gap-3">
                <span className="font-black text-foreground">حالة المزاد</span>
                <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-black text-primary">{statusLabel}</span>
              </div>
              <p className="mt-2 leading-6">{roomStateMessage}</p>
            </div>
            <CardContent className="space-y-5 pt-5">
              <div className="rounded-xl border bg-muted/35 p-3">
                <div className="flex items-center justify-between gap-3">
                  <strong className="text-sm">{statusLabel}</strong>
                  <span className="text-xs font-bold text-primary">
                    {viewerState}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  {roomStateMessage}
                </p>
              </div>
              <div className="rounded-2xl border border-primary/15 bg-primary/5 p-5 text-center">
                <p className="text-sm text-muted-foreground">
                  {isEnded ? "آخر مزايدة" : "المزايدة الحالية"}
                </p>
                <p className="mt-2 text-5xl font-black tracking-tight text-primary">
                  {sar(room.session.current_bid)}
                </p>
                {!isEnded && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    الحد الأدنى للمزايدة التالية: {sar(nextMinimum)}
                  </p>
                )}
                {room.session.highest_bidder_label && (
                  <p className="mt-1 text-xs font-bold">
                    صاحب أعلى مزايدة: {room.session.highest_bidder_label}
                  </p>
                )}
                <p
                  className={`mt-2 text-xs ${room.session.reserve_met ? "text-emerald-600" : "text-amber-600"}`}
                >
                  {room.session.reserve_met
                    ? "بلغت المزايدة الحد المطلوب"
                    : "لم تبلغ المزايدة الحد المطلوب بعد"}
                </p>
              </div>
              <div
                className="grid grid-cols-3 gap-2 text-center text-sm"
                aria-label="حالة القاعة الآن"
              >
                <div className="rounded-lg border p-3">
                  <Gavel className="mx-auto mb-1 h-4 w-4" />
                  <strong>{room.session.bid_count}</strong>
                  <p className="text-xs text-muted-foreground">مزايدة مسجلة</p>
                </div>
                <div className="rounded-lg border p-3"><Eye className="mx-auto mb-1 h-4 w-4"/><strong>{numberEn(watchingCount)}</strong><p className="text-xs text-muted-foreground">متابع الآن</p></div>
                <div className="rounded-lg border p-3">
                  <Users className="mx-auto mb-1 h-4 w-4" />
                  <strong>{room.session.participant_count}</strong>
                  <p className="text-xs text-muted-foreground">مزايد مسجل</p>
                </div>
              </div>

              {isDemo && !showcase ? (
                <Button asChild className="w-full" size="lg">
                  <Link href="/auctions">شوف باقي المزادات</Link>
                </Button>
              ) : (
                !isDemo &&
                !loading &&
                !user &&
                !isEnded && (
                  <Button asChild className="w-full" size="lg">
                    <Link href={`/login?next=/auctions/${room.session.id}`}>
                      سجّل دخولك وشارك
                    </Link>
                  </Button>
                )
              )}
              {showcase && showcaseRole === "visitor" && (
                <Button
                  className="auction-cta w-full shadow-lg"
                  size="lg"
                  onClick={() => { selectShowcaseRole("bidder"); setBidModalOpen(true); }}
                >
                  <Gavel /> زايد الآن
                </Button>
              )}
              {!isDemo &&
                user &&
                !room.participation &&
                !room.viewer.is_seller &&
                room.session.status === "live" && (
                  <Button
                    className="w-full"
                    size="lg"
                    disabled={busy}
                    onClick={() => void join()}
                  >
                    احجز العربون وشارك · {sar(room.session.reservation_amount)}
                  </Button>
                )}
              {canBid && !room.viewer.is_highest_bidder && (
                <Button
                  className={`auction-cta w-full shadow-lg ${timerUrgency === "urgent" || timerUrgency === "critical" ? "animate-pulse" : ""} ${successFlash ? "scale-[1.01] ring-2 ring-emerald-300" : ""}`}
                  size="lg"
                  disabled={busy}
                  onClick={() => setBidModalOpen(true)}
                >
                  {busy ? <span className="inline-flex items-center gap-2"><LoaderCircle className="size-4 animate-spin" /> جارٍ الإرسال...</span> : <span className="inline-flex items-center gap-2"><Gavel /> زايد الآن</span>}
                </Button>
              )}
              {room.viewer.is_seller && (
                <p className="rounded-lg bg-muted p-3 text-center text-sm">
                  أنت عارض هذه السيارة، لذلك لا يمكنك المزايدة عليها.
                </p>
              )}
              {room.viewer.is_highest_bidder && (
                <p className="rounded-lg bg-emerald-50 p-3 text-center text-sm font-bold text-emerald-700">
                  مزايدتك هي الأعلى الآن. نعرض لك أي تغيير فور تسجيله.
                </p>
              )}
              {!room.viewer.is_highest_bidder &&
                myLatestBid &&
                room.session.status === "live" && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-center text-sm font-bold text-amber-900">
                    تم تجاوز مزايدتك الأخيرة البالغة {sar(myLatestBid.amount)}.
                  </p>
                )}
              {message && (
                <div
                  className="relative overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3 text-sm font-semibold text-emerald-800 shadow-sm"
                  role="status"
                >
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                    <span>{message}</span>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-emerald-200/80" />
                  <div className="absolute inset-x-3 bottom-3 h-1.5 rounded-full bg-emerald-600/80 animate-pulse" />
                </div>
              )}
              {error && (
                <div
                  className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 shadow-sm"
                  role="alert"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {room.viewer.is_seller &&
            room.session.status === "waiting_seller_approval" && (
              <Card>
                <CardHeader>
                  <CardTitle>اعتماد البيع</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    آخر مزايدة {sar(room.session.current_bid)}. راجع المبلغ قبل
                    اعتماد قرارك النهائي.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      disabled={busy}
                      onClick={() => void sellerDecision("accepted")}
                    >
                      اعتماد البيع
                    </Button>
                    <Button
                      variant="destructive"
                      disabled={busy}
                      onClick={() => void sellerDecision("rejected")}
                    >
                      عدم اعتماد البيع
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

          <Card className="border-primary/15 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>سجل المزايدات</span>
                <span className="flex items-center gap-1 text-xs font-bold text-muted-foreground">
                  <Eye className="h-4 w-4" /> مباشر
                </span>
              </CardTitle>
              {latestBid && (
                <p className="text-xs text-muted-foreground">
                  آخر مزايدة مسجلة: <strong className="text-foreground">{sar(latestBid.amount)}</strong>
                </p>
              )}
            </CardHeader>
            <CardContent className="max-h-[28rem] space-y-2 overflow-auto" aria-live="polite">
              {orderedBids.length ? (
                orderedBids.map((bid, index) => {
                  const isLatest = index === 0;
                  const isHighest = bid.bidder_label === room.session.highest_bidder_label || bid.is_mine;
                  return (
                    <div
                      key={bid.id}
                      className={`flex items-start justify-between gap-3 rounded-2xl border p-3 text-sm shadow-sm ${isLatest ? "border-primary/45 bg-primary/10" : bid.is_mine ? "border-emerald-200 bg-emerald-50/70" : "bg-card/70"}`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold">{maskBidder(bid.bidder_label)}</p>
                          {isLatest && <Badge variant="outline" className="text-[10px]">أحدث</Badge>}
                          {isHighest && !isLatest && <Badge variant="outline" className="text-[10px]">أعلى</Badge>}
                          {bid.is_mine && <Badge variant="muted" className="text-[10px]">مزايدتك</Badge>}
                        </div>
                        <time className="mt-1 block text-xs text-muted-foreground">
                          {new Date(bid.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}
                        </time>
                        <p className="mt-1 text-[10px] text-muted-foreground">زيادة مباشرة · {index < orderedBids.length - 1 ? sar(Math.max(0, bid.amount - orderedBids[index + 1].amount)) : sar(room.session.min_increment)}</p>
                      </div>
                      <strong className={`shrink-0 text-base ${isLatest ? "text-primary" : "text-foreground"}`}>{sar(bid.amount)}</strong>
                    </div>
                  );
                })
              ) : (
                <div className="py-6 text-center">
                  <p className="font-bold">لم تبدأ المزايدات حتى الآن</p>
                  <p className="mt-1 text-xs text-muted-foreground">ستظهر أول مزايدة هنا فور تسجيلها.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
      <div className="space-y-4">
        <section className="rounded-2xl border border-primary/15 bg-card p-5 shadow-sm">
          <h3 className="text-lg font-black">سيارات مشابهة</h3>
          <p className="mt-1 text-sm text-muted-foreground">تجربة احترافية للمتصفح قبل اتخاذ القرار النهائي.</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {similarVehicles.map((vehicle) => (
              <article key={vehicle.title} className="rounded-2xl border bg-gradient-to-br from-card to-muted/40 p-4 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-primary">{vehicle.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{vehicle.city} · {numberEn(vehicle.mileage)} km</p>
                  </div>
                  <Badge variant="outline">{vehicle.year}</Badge>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-muted-foreground">السعر الحالي</p>
                    <p className="font-black text-primary">{sar(vehicle.price)}</p>
                  </div>
                  <Button type="button" size="sm" variant="outline"><Gavel className="size-4" /> شاهد</Button>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section className="rounded-2xl border border-primary/15 bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-black">قد يعجبك أيضًا</h3>
              <p className="mt-1 text-sm text-muted-foreground">3 مزادات مباشرة تفتح باب المتابعة بسهولة.</p>
            </div>
            <Badge variant="outline">3 مزادات</Badge>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {similarVehicles.slice(0, 3).map((vehicle) => (
              <article key={vehicle.title} className="rounded-2xl border bg-gradient-to-br from-card to-muted/40 p-4 shadow-sm">
                <p className="text-xs font-black text-primary">{vehicle.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{vehicle.city} · {numberEn(vehicle.mileage)} km</p>
                <div className="mt-4 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-muted-foreground">السعر الحالي</p>
                    <p className="font-black text-primary">{sar(vehicle.price)}</p>
                  </div>
                  <Button type="button" size="sm" variant="outline"><Gavel className="size-4" /> شاهد</Button>
                </div>
              </article>
            ))}
          </div>
        </section>
        {showcase && isDemo && (
          <section className="rounded-2xl border border-primary/20 bg-card p-4 shadow-sm" aria-labelledby="showcase-title"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-bold text-primary">معاينة الأدوار</p><h2 id="showcase-title" className="mt-1 font-black">شاهد القاعة من كل دور</h2><p className="mt-1 text-xs text-muted-foreground">التبديل محلي ولا يتصل بحسابات أو مدفوعات.</p></div><div className="grid grid-cols-2 gap-2 sm:flex" role="group" aria-label="اختيار دور العرض">{([{ key: "visitor", label: "زائر", icon: Eye },{ key: "bidder", label: "مزايد", icon: UserRound },{ key: "highest", label: "أعلى مزايد", icon: Crown },{ key: "seller", label: "العارض", icon: Gavel }] as const).map(({ key, label, icon: Icon }) => <Button key={key} type="button" size="sm" variant={showcaseRole === key ? "default" : "outline"} onClick={() => selectShowcaseRole(key)} aria-pressed={showcaseRole === key}><Icon className="h-4 w-4" /> {label}</Button>)}</div></div></section>
        )}
      </div>
      {galleryOpen && room.media.length > 0 && <div className="fixed inset-0 z-[80] flex flex-col items-center justify-center overflow-auto bg-black/95 p-4 pb-24 text-white" role="dialog" aria-modal="true" aria-label="معرض صور السيارة"><button type="button" onClick={() => setGalleryOpen(false)} className="absolute end-4 top-4 z-10 grid size-11 place-items-center rounded-full bg-white/15 transition hover:bg-white/25" aria-label="إغلاق المعرض"><X/></button>{room.media.length > 1 && <button type="button" onClick={() => { setGalleryZoom(false); setActiveMedia((current) => (current - 1 + room.media.length) % room.media.length); }} className="fixed start-4 z-10 grid size-11 place-items-center rounded-full bg-white/15 transition hover:bg-white/25" aria-label="الصورة السابقة"><ChevronRight/></button>}<button type="button" onClick={() => setGalleryZoom((current) => !current)} className={`shrink-0 bg-center bg-no-repeat transition-all duration-300 ${galleryZoom ? "h-[120vh] w-[140vw] cursor-zoom-out bg-cover" : "h-[72vh] w-[88vw] cursor-zoom-in bg-contain"}`} style={{backgroundImage:`url(${JSON.stringify(room.media[activeMedia]?.url).slice(1,-1)})`}} aria-label={galleryZoom ? "تصغير الصورة" : "تكبير الصورة"}/>{room.media.length > 1 && <button type="button" onClick={() => { setGalleryZoom(false); setActiveMedia((current) => (current + 1) % room.media.length); }} className="fixed end-4 z-10 grid size-11 place-items-center rounded-full bg-white/15 transition hover:bg-white/25" aria-label="الصورة التالية"><ChevronLeft/></button>}<div className="fixed inset-x-0 bottom-3 mx-auto flex max-w-[min(90vw,42rem)] items-center gap-2 overflow-x-auto rounded-2xl bg-black/70 p-2 backdrop-blur"><span className="shrink-0 px-2 text-xs font-bold">{activeMedia + 1}/{room.media.length}</span>{room.media.map((media,index)=><button key={media.id} type="button" onClick={()=>{setGalleryZoom(false);setActiveMedia(index);}} className={`h-14 w-20 shrink-0 rounded-lg border-2 bg-cover bg-center transition ${activeMedia===index?"border-primary scale-105":"border-white/20 opacity-65 hover:opacity-100"}`} style={{backgroundImage:`url(${JSON.stringify(media.url).slice(1,-1)})`}} aria-label={`عرض الصورة ${index+1}`} aria-current={activeMedia===index?"true":undefined}/>)}</div></div>}
      {message && <div className="fixed inset-x-4 top-24 z-[90] max-w-sm animate-in slide-in-from-top-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800 shadow-xl sm:inset-x-auto sm:end-4" role="status">{message}</div>}
      {bidModalOpen && canBid && !room.viewer.is_highest_bidder && (
        <div className="fixed inset-0 z-[70] grid place-items-end bg-slate-950/60 p-0 backdrop-blur-sm sm:place-items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="demo-bid-title" onMouseDown={(event) => { if (event.target === event.currentTarget) setBidModalOpen(false); }}>
          <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="mb-5"><p className="text-xs font-bold text-primary">{isDemo ? "معاينة المزايدة" : "مزايدة مباشرة"}</p><h2 id="demo-bid-title" className="mt-1 text-2xl font-black">تأكيد المزايدة</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{isDemo ? "راجع القيمة قبل التأكيد. هذه الخطوة توضح آلية المشاركة قبل الإطلاق." : "راجع قيمة المزايدة الجديدة قبل إرسالها."}</p></div>
            <div className="mb-4 grid grid-cols-2 gap-2"><div className="rounded-xl bg-muted p-3"><span className="text-xs text-muted-foreground">السعر الحالي</span><strong className="mt-1 block text-lg text-primary">{sar(room.session.current_bid)}</strong></div><div className="rounded-xl bg-muted p-3"><span className="text-xs text-muted-foreground">أقل مزايدة مسموحة</span><strong className="mt-1 block text-lg">{sar(nextMinimum)}</strong></div></div>
            <label className="grid gap-2 text-sm font-bold" htmlFor="demo-bid-amount">قيمة المزايدة<Input id="demo-bid-amount" autoFocus inputMode="numeric" type="number" min={nextMinimum} step={room.session.min_increment} value={amount} onChange={(event) => setAmount(Number(event.target.value))} /></label>
            <div className="mt-3 grid grid-cols-3 gap-2" aria-label="زيادات سريعة">{[500,1000,5000].map((increment) => <Button key={increment} type="button" variant="outline" size="sm" onClick={() => setAmount((current) => Math.max(nextMinimum, current) + increment)}>+{numberEn(increment)}</Button>)}</div>
            {isDemo && <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border bg-muted/35 p-3 text-sm leading-6"><input type="checkbox" checked={termsAccepted} onChange={(event)=>setTermsAccepted(event.target.checked)} className="mt-1 size-4 accent-[hsl(var(--primary))]"/><span>أوافق على شروط المزاد وأؤكد مراجعة قيمة المزايدة.</span></label>}
            <div className="mt-6 grid grid-cols-2 gap-2"><Button variant="outline" size="lg" disabled={busy} onClick={() => setBidModalOpen(false)}>إلغاء</Button><Button size="lg" disabled={busy || amount < nextMinimum || (isDemo && !termsAccepted)} onClick={async () => { if (isDemo) { placeShowcaseBid(); setBidModalOpen(false); return; } const placed = await placeBid(); if (placed) setBidModalOpen(false); }}><Gavel /> {busy ? "جارٍ التسجيل..." : "تأكيد المزايدة"}</Button></div>
          </div>
        </div>
      )}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 px-4 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-muted-foreground">
              {isEnded ? "آخر مزايدة" : "المزايدة الحالية"}
            </p>
            <p className="font-black text-primary">
              {sar(room.session.current_bid)}
            </p>
          </div>
          {isDemo && !showcase ? (
            <Button asChild size="lg">
              <Link href="/auctions">شوف المزادات</Link>
            </Button>
          ) : isEnded ? (
            <Button size="lg" disabled>
              {statusLabel}
            </Button>
          ) : room.session.status === "scheduled" ? (
            <Button size="lg" disabled>
              يفتح قريب
            </Button>
          ) : canBid && !room.viewer.is_highest_bidder ? (
            <Button type="button" size="lg" className={`auction-cta ${timerUrgency === "urgent" || timerUrgency === "critical" ? "animate-pulse" : ""}`} onClick={() => { if (showcase && isDemo && showcaseRole === "visitor") selectShowcaseRole("bidder"); setBidModalOpen(true); }}><Gavel /> زايد الآن</Button>
          ) : (
            <Button asChild size="lg"><a href="#auction-action"><Gavel /> ارجع للمزايدة</a></Button>
          )}
        </div>
      </div>
    </div>
  );
}
