import type { AuctionRoom } from "@/domain/auction-room";
import {
  DEFAULT_MARKETPLACE_FILTERS,
  searchMarketplaceItems,
  type MarketplaceFilters,
  type MarketplaceItem,
  type MarketplaceResult,
} from "@/domain/marketplace";

type CatalogueVehicle = {
  make: string;
  model: string;
  name: string;
  bodyType: MarketplaceItem["bodyType"];
  fuel: MarketplaceItem["fuel"];
  transmission: MarketplaceItem["transmission"];
  basePrice: number;
  engineSize: number;
  power: number;
  image: string;
};

const CATALOGUE: CatalogueVehicle[] = [
  { make: "Toyota", model: "Camry", name: "تويوتا كامري", bodyType: "sedan", fuel: "petrol", transmission: "automatic", basePrice: 112000, engineSize: 2.5, power: 204, image: "photo-1621007947382-bb3c3994e3fb" },
  { make: "Toyota", model: "Corolla", name: "تويوتا كورولا", bodyType: "sedan", fuel: "petrol", transmission: "cvt", basePrice: 85000, engineSize: 2.0, power: 168, image: "photo-1594502184342-2e12f877aa73" },
  { make: "Hyundai", model: "Elantra", name: "هيونداي إلنترا", bodyType: "sedan", fuel: "petrol", transmission: "automatic", basePrice: 92000, engineSize: 2.0, power: 157, image: "photo-1590362891991-f776e747a588" },
  { make: "Nissan", model: "Sunny", name: "نيسان صني", bodyType: "sedan", fuel: "petrol", transmission: "cvt", basePrice: 69000, engineSize: 1.6, power: 118, image: "photo-1549317661-bd32c8ce0db2" },
  { make: "Kia", model: "Sportage", name: "كيا سبورتاج", bodyType: "suv", fuel: "petrol", transmission: "automatic", basePrice: 115000, engineSize: 2.0, power: 159, image: "photo-1519641471654-76ce0107ad1b" },
  { make: "Toyota", model: "Land Cruiser", name: "تويوتا لاندكروزر", bodyType: "suv", fuel: "petrol", transmission: "automatic", basePrice: 335000, engineSize: 3.5, power: 409, image: "photo-1533473359331-0135ef1b58bf" },
  { make: "Nissan", model: "Patrol", name: "نيسان باترول", bodyType: "suv", fuel: "petrol", transmission: "automatic", basePrice: 330000, engineSize: 3.8, power: 316, image: "photo-1503376780353-7e6692767b70" },
  { make: "Toyota", model: "Hilux", name: "تويوتا هايلكس", bodyType: "pickup", fuel: "diesel", transmission: "automatic", basePrice: 145000, engineSize: 2.8, power: 201, image: "photo-1606664515524-ed2f786a0bd6" },
  { make: "Nissan", model: "Altima", name: "نيسان ألتيما", bodyType: "sedan", fuel: "petrol", transmission: "cvt", basePrice: 118000, engineSize: 2.5, power: 188, image: "photo-1609521263047-f8f205293f24" },
  { make: "Kia", model: "K5", name: "كيا K5", bodyType: "sedan", fuel: "petrol", transmission: "automatic", basePrice: 118000, engineSize: 2.5, power: 194, image: "photo-1553440569-bcc63803a83d" },
  { make: "Lexus", model: "ES", name: "لكزس ES", bodyType: "sedan", fuel: "petrol", transmission: "automatic", basePrice: 215000, engineSize: 2.5, power: 204, image: "photo-1542282088-72c9c27ed0cd" },
  { make: "GMC", model: "Yukon", name: "جي إم سي يوكون", bodyType: "suv", fuel: "petrol", transmission: "automatic", basePrice: 315000, engineSize: 5.3, power: 355, image: "photo-1533106418989-88406c7cc8ca" },
  { make: "Chevrolet", model: "Tahoe", name: "شيفروليه تاهو", bodyType: "suv", fuel: "petrol", transmission: "automatic", basePrice: 285000, engineSize: 5.3, power: 355, image: "photo-1551830820-330a71b99659" },
  { make: "Lexus", model: "LX", name: "لكزس LX", bodyType: "suv", fuel: "petrol", transmission: "automatic", basePrice: 565000, engineSize: 3.5, power: 409, image: "photo-1534093607318-f025413f49cb" },
  { make: "Hyundai", model: "Accent", name: "هيونداي أكسنت", bodyType: "sedan", fuel: "petrol", transmission: "automatic", basePrice: 78000, engineSize: 1.5, power: 115, image: "photo-1552519507-da3b142c6e3d" },
  { make: "Toyota", model: "Yaris", name: "تويوتا يارس", bodyType: "sedan", fuel: "petrol", transmission: "cvt", basePrice: 68000, engineSize: 1.3, power: 97, image: "photo-1492144534655-ae79c964c9d7" },
  { make: "Mazda", model: "CX-5", name: "مازدا CX-5", bodyType: "suv", fuel: "petrol", transmission: "automatic", basePrice: 130000, engineSize: 2.5, power: 190, image: "photo-1618843479313-40f8afb4b4d8" },
  { make: "Ford", model: "Territory", name: "فورد تيريتوري", bodyType: "suv", fuel: "petrol", transmission: "automatic", basePrice: 125000, engineSize: 1.8, power: 190, image: "photo-1555215695-3004980ad54e" },
  { make: "Toyota", model: "Fortuner", name: "تويوتا فورتشنر", bodyType: "suv", fuel: "petrol", transmission: "automatic", basePrice: 145000, engineSize: 2.7, power: 164, image: "photo-1523983388277-336a66bf9bcd" },
  { make: "Isuzu", model: "D-Max", name: "إيسوزو دي-ماكس", bodyType: "pickup", fuel: "diesel", transmission: "automatic", basePrice: 125000, engineSize: 3.0, power: 190, image: "photo-1503736334956-4c8f8e92946d" },
  { make: "Honda", model: "Accord", name: "هوندا أكورد", bodyType: "sedan", fuel: "petrol", transmission: "cvt", basePrice: 155000, engineSize: 1.5, power: 192, image: "photo-1525609004556-c46c7d6cf023" },
  { make: "Hyundai", model: "Tucson", name: "هيونداي توسان", bodyType: "suv", fuel: "petrol", transmission: "automatic", basePrice: 125000, engineSize: 2.0, power: 156, image: "photo-1617788138017-80ad40651399" },
  { make: "Toyota", model: "RAV4", name: "تويوتا راف فور", bodyType: "suv", fuel: "petrol", transmission: "automatic", basePrice: 145000, engineSize: 2.5, power: 204, image: "photo-1605559424843-9e4c228bf1c2" },
  { make: "Hyundai", model: "Sonata", name: "هيونداي سوناتا", bodyType: "sedan", fuel: "petrol", transmission: "automatic", basePrice: 112000, engineSize: 2.5, power: 191, image: "photo-1619767886558-efdc259cde1a" },
  { make: "Kia", model: "Pegas", name: "كيا بيجاس", bodyType: "sedan", fuel: "petrol", transmission: "automatic", basePrice: 57000, engineSize: 1.4, power: 95, image: "photo-1560958089-b8a1929cea89" },
];

// The first screen favors models commonly seen in the Saudi market. The full
// catalogue remains available further into discovery without cloning cards.
const SAUDI_SHOWCASE_ORDER = [0, 5, 6, 7, 1, 2, 3, 8, 9, 10, 11, 12, 4, 23, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24]
  .map((index) => CATALOGUE[index]);

const CITIES = ["الرياض", "جدة", "الدمام", "الخبر", "مكة المكرمة", "المدينة المنورة", "بريدة", "أبها", "تبوك", "الأحساء"];
const COLORS = ["white", "black", "silver", "grey", "blue", "brown", "red"];
const FEATURES = [
  ["apple_carplay", "camera_rear", "cruise_control", "parking_sensors", "alloy_wheels"],
  ["leather_seats", "camera_360", "blind_spot", "keyless", "led_lights"],
  ["panoramic_roof", "adaptive_cruise", "lane_keep", "electric_seats", "premium_audio"],
  ["remote_start", "dual_zone_ac", "navigation", "push_start", "airbags"],
];
function imageUrl(id: string, width = 1400) {
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=84`;
}

function statusFor(index: number): MarketplaceItem["status"] {
  const slot = index % 10;
  if (slot < 4) return "live";
  if (slot < 7) return "upcoming";
  if (slot === 9 && index % 20 === 9) return "paused";
  return "ended";
}

function roundPrice(value: number) {
  return Math.round(value / 500) * 500;
}

function makeDemoItem(
  index: number,
  base: CatalogueVehicle,
  now = Date.now(),
): MarketplaceItem {
  const isCamryShowcase = index === 0;
  const variant = Math.floor(index / CATALOGUE.length);
  const status = statusFor(index);
  const year = 2025 - ((index + variant) % 7);
  const mileageKm = isCamryShowcase ? 8672 : 12000 + ((index * 9137 + variant * 4700) % 168000);
  const ageFactor = Math.max(0.43, 1 - (2026 - year) * 0.085 - mileageKm / 900000);
  const marketPrice = roundPrice(base.basePrice * ageFactor);
  const startingBid = isCamryShowcase ? 72000 : roundPrice(marketPrice * (0.66 + (index % 5) * 0.025));
  const bidCount = isCamryShowcase ? 42 : status === "upcoming" ? 0 : 5 + ((index * 7) % 46);
  const currentBid = isCamryShowcase ? 87500 : status === "upcoming" ? startingBid : roundPrice(Math.min(marketPrice * 1.04, startingBid + bidCount * (750 + (index % 4) * 250)));
  // Keep every active showcase auction comfortably beyond the next 24 hours.
  // The catalogue is regenerated per request, so countdowns never go stale.
  const liveOffsetMinutes = 26 * 60 + (index * 37) % (12 * 60);
  const upcomingOffsetHours = 2 + (index * 5) % 96;
  const endedOffsetHours = 2 + (index * 7) % 168;
  const startsAt = status === "upcoming"
    ? new Date(now + upcomingOffsetHours * 3600000).toISOString()
    : new Date(now - (status === "ended" ? endedOffsetHours + 22 : 1 + (index % 8)) * 3600000).toISOString();
  const endsAt = status === "live" || status === "paused"
    ? new Date(now + liveOffsetMinutes * 60000).toISOString()
    : status === "upcoming"
      ? new Date(now + (upcomingOffsetHours + 24) * 3600000).toISOString()
      : new Date(now - endedOffsetHours * 3600000).toISOString();
  const id = `demo-auction-${String(index + 1).padStart(3, "0")}`;
  const vehicleId = `demo-vehicle-${String(index + 1).padStart(3, "0")}`;
  const camryMedia = [
    { file: "exterior-cover.webp", category: "exterior" as const },
    { file: "interior-front.webp", category: "interior" as const },
    { file: "interior-rear.webp", category: "interior" as const },
    { file: "engine.webp", category: "engine" as const },
  ];
  const cover = isCamryShowcase ? "/media/vehicles/camry-2025/exterior-cover.webp" : imageUrl(base.image);
  const images = isCamryShowcase
    ? camryMedia.map((media, imageIndex) => ({
        id: `${vehicleId}-image-${imageIndex + 1}`,
        url: `/media/vehicles/camry-2025/${media.file}`,
        isCover: imageIndex === 0,
        sortOrder: imageIndex,
        category: media.category,
      }))
    : [1400, 1000, 800].map((width, imageIndex) => ({ id: `${vehicleId}-image-${imageIndex + 1}`, url: `${imageUrl(base.image, width)}&crop=entropy&sat=${imageIndex === 1 ? -8 : 0}`, isCover: imageIndex === 0, sortOrder: imageIndex }));
  const condition = isCamryShowcase ? "excellent" : index % 7 === 0 ? "good" : "excellent";
  const hasFullHistory = index % 4 !== 0;
  const hasMinorAccident = index % 11 === 0;
  return {
    id,
    vehicleId,
    title: isCamryShowcase ? "تويوتا كامري Grande 2025" : `${base.name} ${year}`,
    make: base.make,
    model: base.model,
    year,
    mileageKm,
    city: isCamryShowcase ? "الرياض" : CITIES[index % CITIES.length],
    condition,
    fuel: base.fuel,
    transmission: base.transmission,
    bodyType: base.bodyType,
    exteriorColor: isCamryShowcase ? "black" : COLORS[index % COLORS.length],
    imageUrl: cover,
    images,
    videoUrl: isCamryShowcase ? "/media/vehicles/camry-2025/walkaround.mp4" : undefined,
    status,
    startsAt,
    endsAt,
    currentBid,
    startingBid,
    nextMinimumBid: currentBid + (currentBid > 250000 ? 2500 : currentBid > 100000 ? 1000 : 500),
    bidCount,
    participantCount: isCamryShowcase ? 18 : status === "upcoming" ? 3 + (index % 17) : 4 + ((index * 3) % 31),
    reservationAmount: isCamryShowcase ? 2500 : currentBid > 250000 ? 10000 : currentBid > 100000 ? 5000 : 2500,
    reserveMet: status === "ended" || bidCount > 18,
    descriptionAr: isCamryShowcase
      ? "تويوتا كامري Grande موديل 2025 باللون الأسود، ممشى 8,672 كم. مواصفات سعودية، داخلية جلد سوداء، وسجل صيانة منتظم. السيارة مرفق لها صور خارجية وداخلية وصورة للمحرك وفيديو كامل قبل دخول المزاد."
      : `سيارة ${year} معروضة في ${CITIES[index % CITIES.length]}. بيانات العرض تشمل الممشى والمواصفات الأساسية ومعلومات الحالة المتاحة قبل دخول المزاد.`,
    descriptionEn: "",
    features: isCamryShowcase
      ? ["leather_seats", "camera_rear", "parking_sensors", "blind_spot", "cruise_control", "apple_carplay", "keyless"]
      : FEATURES[index % FEATURES.length],
    engineSize: base.engineSize || null,
    engineSizeUnit: "L",
    enginePowerHp: base.power,
    regionalSpecs: isCamryShowcase ? "saudi" : index % 8 === 0 ? "gcc" : "saudi",
    serviceHistory: isCamryShowcase ? "full_agency" : hasFullHistory ? (index % 3 === 0 ? "full_agency" : "full_private") : "unknown",
    accidentHistory: isCamryShowcase ? "none" : hasMinorAccident ? "minor" : index % 9 === 0 ? "unknown" : "none",
    paintStatus: isCamryShowcase ? "original" : hasMinorAccident ? "good" : "original",
    chassisStatus: "original",
    engineStatus: isCamryShowcase ? "excellent" : condition,
    gearboxStatus: condition,
    seller: {
      display_name: isCamryShowcase ? "معرض النخبة للسيارات" : index % 5 === 0 ? "معرض سيارات" : index % 7 === 0 ? "شركة سيارات" : "بائع خاص",
      seller_type: index % 5 === 0 ? "dealer" : index % 7 === 0 ? "company" : "individual",
      city: isCamryShowcase ? "الرياض" : CITIES[index % CITIES.length],
    },
    createdAt: new Date(now - ((index * 5) % 30) * 3600000).toISOString(),
    isDemo: true,
  };
}

export function createDemoMarketplaceItems(referenceTime = Date.now()) {
  return Array.from({ length: 100 }, (_, index) =>
    makeDemoItem(
      index,
      SAUDI_SHOWCASE_ORDER[index % SAUDI_SHOWCASE_ORDER.length],
      referenceTime,
    ),
  );
}

export const DEMO_MARKETPLACE_ITEMS: MarketplaceItem[] =
  createDemoMarketplaceItems();

function paginate(items: MarketplaceItem[], filters: MarketplaceFilters): MarketplaceResult {
  const filtered = searchMarketplaceItems([...items], filters);
  const start = (filters.page - 1) * filters.pageSize;
  return {
    items: filtered.slice(start, start + filters.pageSize),
    total: filtered.length,
    page: filters.page,
    pageSize: filters.pageSize,
    hasMore: start + filters.pageSize < filtered.length,
    suggestions: [...new Set(items.flatMap((item) => [item.make, item.model, item.city]))].slice(0, 40),
  };
}

export const demoMarketplace = {
  list(filters: MarketplaceFilters = DEFAULT_MARKETPLACE_FILTERS) {
    return paginate(createDemoMarketplaceItems(), filters);
  },
  landing() {
    const all = createDemoMarketplaceItems();
    const live = all.filter((item) => item.status === "live");
    const liveCards = live.slice(0, 4);
    const liveIds = new Set(liveCards.map((item) => item.id));
    const endingSoon = [...live]
      .filter((item) => !liveIds.has(item.id))
      .sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt))
      .slice(0, 4);
    const primaryIds = new Set([...liveCards, ...endingSoon].map((item) => item.id));
    const featured = [...all]
      .filter((item) => !primaryIds.has(item.id))
      .sort((a, b) => b.bidCount + b.participantCount - (a.bidCount + a.participantCount))
      .slice(0, 4);
    const shownIds = new Set([...liveCards, ...endingSoon, ...featured].map((item) => item.id));
    return {
      all,
      live: liveCards,
      endingSoon,
      featured,
      premium: [...all].filter((item) => !shownIds.has(item.id)).sort((a, b) => b.currentBid - a.currentBid).slice(0, 4),
      recent: [...all].filter((item) => !shownIds.has(item.id)).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 4),
      ended: all.filter((item) => item.status === "ended").sort((a, b) => Date.parse(b.endsAt) - Date.parse(a.endsAt)).slice(0, 4),
    };
  },
  getVehicle(vehicleId: string) {
    return createDemoMarketplaceItems().find((item) => item.vehicleId === vehicleId) ?? null;
  },
  getAuction(auctionId: string) {
    const item = createDemoMarketplaceItems().find((entry) => entry.id === auctionId);
    return item ? toDemoAuctionRoom(item) : null;
  },
};

function toDemoAuctionRoom(item: MarketplaceItem): AuctionRoom {
  const minIncrement = item.nextMinimumBid - item.currentBid;
  const bidderLabels = ["مزايد ••٢١", "مزايد ••٧٤", "مزايد ••٠٨", "مزايد ••٤٦", "مزايد ••٩٢"];
  const shownBids = Math.min(8, item.bidCount);
  return {
    session: {
      id: item.id,
      vehicle_id: item.vehicleId,
      status: item.status === "upcoming" ? "scheduled" : item.status === "ended" ? "completed" : item.status,
      starts_at: item.startsAt,
      ends_at: item.endsAt,
      starting_bid: item.startingBid,
      current_bid: item.currentBid,
      min_increment: minIncrement,
      reservation_amount: item.reservationAmount,
      bid_count: item.bidCount,
      participant_count: item.participantCount,
      highest_bidder_id: item.bidCount ? "demo-bidder" : null,
      highest_bidder_label: item.bidCount ? bidderLabels[0] : null,
      extension_count: item.status === "live" && item.bidCount > 35 ? 1 : 0,
      max_extensions: 5,
      reserve_met: item.reserveMet,
      seller_decision_due_at: null,
      server_time: new Date().toISOString(),
    },
    vehicle: {
      id: item.vehicleId,
      title: item.title,
      make: item.make,
      model: item.model,
      year: item.year,
      mileage_km: item.mileageKm,
      city: item.city,
      condition: item.condition as AuctionRoom["vehicle"]["condition"],
      description_ar: item.descriptionAr,
      description_en: item.descriptionEn,
      body_type: item.bodyType,
      exterior_color: item.exteriorColor,
      interior_color: "black",
      transmission: item.transmission,
      fuel_type: item.fuel,
      engine_size: item.engineSize,
      engine_size_unit: item.engineSizeUnit,
      engine_power_hp: item.enginePowerHp,
      regional_specs: item.regionalSpecs,
      service_history: item.serviceHistory,
      accident_history: item.accidentHistory,
      paint_status: item.paintStatus,
      chassis_status: item.chassisStatus,
      engine_status: item.engineStatus,
      gearbox_status: item.gearboxStatus,
      features: item.features,
    },
    seller: item.seller,
    viewer: { is_seller: false, is_highest_bidder: false },
    media: item.images.map((image) => ({ id: image.id, url: image.url, is_cover: image.isCover, sort_order: image.sortOrder, category: image.category })),
    video_url: item.videoUrl,
    bids: Array.from({ length: shownBids }, (_, index) => ({
      id: `${item.id}-demo-bid-${index + 1}`,
      amount: Math.max(item.startingBid, item.currentBid - index * minIncrement),
      created_at: new Date(Date.now() - (index * 4 + 2) * 60000).toISOString(),
      bidder_label: bidderLabels[index % bidderLabels.length],
      is_mine: false,
    })),
    participation: null,
  };
}
