import type { AuctionRoom } from "@/domain/auction-room";

export type MarketplaceStatus = "live" | "upcoming" | "paused" | "ended";
export type MarketplaceSort =
  | "ending-soon"
  | "newest"
  | "price-low"
  | "price-high"
  | "most-active";

export type MarketplaceFilters = {
  query: string;
  make: string;
  model: string;
  yearFrom?: number;
  yearTo?: number;
  priceFrom?: number;
  priceTo?: number;
  city: string;
  condition: string;
  fuel: string;
  transmission: string;
  bodyType: string;
  mileageMax?: number;
  status: MarketplaceStatus | "all";
  sort: MarketplaceSort;
  page: number;
  pageSize: number;
};

export type MarketplaceItem = {
  id: string;
  vehicleId: string;
  title: string;
  make: string;
  model: string;
  year: number;
  mileageKm: number;
  city: string;
  condition: string;
  fuel: string;
  transmission: string;
  bodyType: string;
  exteriorColor: string;
  imageUrl: string | null;
  images: Array<{
    id: string;
    url: string;
    isCover: boolean;
    sortOrder: number;
    category?: "exterior" | "interior" | "engine";
  }>;
  videoUrl?: string;
  status: MarketplaceStatus;
  startsAt: string;
  endsAt: string;
  currentBid: number;
  startingBid: number;
  nextMinimumBid: number;
  bidCount: number;
  participantCount: number;
  reservationAmount: number;
  reserveMet: boolean;
  descriptionAr: string;
  descriptionEn: string;
  features: string[];
  engineSize: number | null;
  engineSizeUnit: string;
  enginePowerHp: number | null;
  regionalSpecs: string;
  serviceHistory: string;
  accidentHistory: string;
  paintStatus: string;
  chassisStatus: string;
  engineStatus: string;
  gearboxStatus: string;
  seller: AuctionRoom["seller"];
  createdAt: string;
  /** Showcase-only inventory. Never persisted or passed to auction RPCs. */
  isDemo?: boolean;
};

export type MarketplaceResult = {
  items: MarketplaceItem[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
  suggestions: string[];
};

export const DEFAULT_MARKETPLACE_FILTERS: MarketplaceFilters = {
  query: "",
  make: "",
  model: "",
  city: "",
  condition: "",
  fuel: "",
  transmission: "",
  bodyType: "",
  status: "all",
  sort: "ending-soon",
  page: 1,
  pageSize: 12,
};

function includesMarketplaceValue(value: string, query: string) {
  return value.toLocaleLowerCase().includes(query.toLocaleLowerCase());
}

export function searchMarketplaceItems(items: MarketplaceItem[], filters: MarketplaceFilters) {
  const query = filters.query.trim();
  const filtered = items.filter((item) => {
    if (query && ![item.title, item.make, item.model, item.city, String(item.year)].some((value) => includesMarketplaceValue(value, query))) return false;
    if (filters.make && item.make !== filters.make) return false;
    if (filters.model && item.model !== filters.model) return false;
    if (filters.city && item.city !== filters.city) return false;
    if (filters.condition && item.condition !== filters.condition) return false;
    if (filters.fuel && item.fuel !== filters.fuel) return false;
    if (filters.transmission && item.transmission !== filters.transmission) return false;
    if (filters.bodyType && item.bodyType !== filters.bodyType) return false;
    if (filters.status !== "all" && item.status !== filters.status) return false;
    if (filters.yearFrom && item.year < filters.yearFrom) return false;
    if (filters.yearTo && item.year > filters.yearTo) return false;
    if (filters.priceFrom && item.currentBid < filters.priceFrom) return false;
    if (filters.priceTo && item.currentBid > filters.priceTo) return false;
    if (filters.mileageMax && item.mileageKm > filters.mileageMax) return false;
    return true;
  });
  return filtered.sort((a, b) => {
    if (filters.sort === "newest") return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    if (filters.sort === "price-low") return a.currentBid - b.currentBid;
    if (filters.sort === "price-high") return b.currentBid - a.currentBid;
    if (filters.sort === "most-active") return (b.bidCount + b.participantCount) - (a.bidCount + a.participantCount);
    const statusOrder: Record<MarketplaceStatus, number> = { live: 0, upcoming: 1, paused: 2, ended: 3 };
    const statusDifference = statusOrder[a.status] - statusOrder[b.status];
    if (statusDifference) return statusDifference;
    return Date.parse(a.status === "upcoming" ? a.startsAt : a.endsAt) - Date.parse(b.status === "upcoming" ? b.startsAt : b.endsAt);
  });
}

export function marketplaceStatus(status: string): MarketplaceStatus {
  if (status === "scheduled") return "upcoming";
  if (status === "paused") return "paused";
  return "live";
}

export function roomToMarketplaceItem(room: AuctionRoom): MarketplaceItem {
  const cover = room.media.find((media) => media.is_cover) ?? room.media[0];
  return {
    id: room.session.id,
    vehicleId: room.vehicle.id,
    title: room.vehicle.title,
    make: room.vehicle.make,
    model: room.vehicle.model,
    year: room.vehicle.year,
    mileageKm: room.vehicle.mileage_km,
    city: room.vehicle.city,
    condition: room.vehicle.condition,
    fuel: room.vehicle.fuel_type,
    transmission: room.vehicle.transmission,
    bodyType: room.vehicle.body_type,
    exteriorColor: room.vehicle.exterior_color,
    imageUrl: cover?.url ?? null,
    images: room.media.map((media) => ({ id: media.id, url: media.url, isCover: media.is_cover, sortOrder: media.sort_order, category: media.category })),
    videoUrl: room.video_url,
    status: marketplaceStatus(room.session.status),
    startsAt: room.session.starts_at,
    endsAt: room.session.ends_at,
    currentBid: room.session.current_bid,
    startingBid: room.session.starting_bid,
    nextMinimumBid: room.session.current_bid + room.session.min_increment,
    bidCount: room.session.bid_count,
    participantCount: room.session.participant_count,
    reservationAmount: room.session.reservation_amount,
    reserveMet: room.session.reserve_met,
    descriptionAr: room.vehicle.description_ar,
    descriptionEn: room.vehicle.description_en,
    features: room.vehicle.features ?? [],
    engineSize: room.vehicle.engine_size,
    engineSizeUnit: room.vehicle.engine_size_unit,
    enginePowerHp: room.vehicle.engine_power_hp,
    regionalSpecs: room.vehicle.regional_specs,
    serviceHistory: room.vehicle.service_history,
    accidentHistory: room.vehicle.accident_history,
    paintStatus: room.vehicle.paint_status,
    chassisStatus: room.vehicle.chassis_status,
    engineStatus: room.vehicle.engine_status,
    gearboxStatus: room.vehicle.gearbox_status,
    seller: room.seller,
    createdAt: room.session.starts_at,
  };
}

export function auctionHeat(item: MarketplaceItem) {
  const score = item.bidCount * 2 + item.participantCount * 3;
  if (score >= 35) return { level: "hot", label: "نشاط مرتفع", bars: 3 } as const;
  if (score >= 12) return { level: "warm", label: "نشاط متوسط", bars: 2 } as const;
  return { level: "calm", label: "نشاط هادئ", bars: 1 } as const;
}

function numberParam(value: string | string[] | undefined) {
  const parsed = Number(Array.isArray(value) ? value[0] : value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

export function parseMarketplaceFilters(params: Record<string, string | string[] | undefined>): MarketplaceFilters {
  const value = (key: string) => {
    const current = params[key];
    return (Array.isArray(current) ? current[0] : current)?.trim() ?? "";
  };
  const status = value("status");
  const sort = value("sort");
  return {
    ...DEFAULT_MARKETPLACE_FILTERS,
    query: value("q").slice(0, 120),
    make: value("make"), model: value("model"), city: value("city"),
    condition: value("condition"), fuel: value("fuel"), transmission: value("transmission"), bodyType: value("bodyType"),
    yearFrom: numberParam(params.yearFrom), yearTo: numberParam(params.yearTo),
    priceFrom: numberParam(params.priceFrom), priceTo: numberParam(params.priceTo), mileageMax: numberParam(params.mileageMax),
    status: ["live", "upcoming", "paused", "ended"].includes(status) ? status as MarketplaceStatus : "all",
    sort: ["ending-soon", "newest", "price-low", "price-high", "most-active"].includes(sort) ? sort as MarketplaceSort : "ending-soon",
    page: Math.max(1, numberParam(params.page) ?? 1),
    pageSize: Math.min(24, Math.max(6, numberParam(params.pageSize) ?? 12)),
  };
}
