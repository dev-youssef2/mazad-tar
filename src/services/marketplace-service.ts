import type { AppSupabaseClient } from "@/lib/supabase/types";
import { auctionRepository } from "@/repositories/auction-repository";
import { bidRepository } from "@/repositories/bid-repository";
import { vehicleRepository, type VehicleRow } from "@/repositories/vehicle-repository";
import { vehicleMediaRepository } from "@/repositories/vehicle-media-repository";
import {
  roomToMarketplaceItem,
  searchMarketplaceItems,
  type MarketplaceFilters,
  type MarketplaceItem,
  type MarketplaceResult,
} from "@/domain/marketplace";
import { createDemoMarketplaceItems, demoMarketplace } from "@/mock/marketplace-demo";
import { isShowcaseDataEnabled } from "@/lib/showcase";

const DISCOVERY_STATUSES = ["live", "scheduled", "paused"] as const;

async function mapWithConcurrency<T, R>(values: T[], limit: number, mapper: (value: T) => Promise<R | null>) {
  const output: R[] = [];
  let cursor = 0;
  async function worker() {
    while (cursor < values.length) {
      const index = cursor++;
      try {
        const result = await mapper(values[index]);
        if (result) output.push(result);
      } catch {
        // A single unavailable room must not take down marketplace discovery.
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, worker));
  return output;
}

export type MarketplaceSearchProvider = {
  search(items: MarketplaceItem[], filters: MarketplaceFilters): MarketplaceItem[];
};

export const structuredMarketplaceSearch: MarketplaceSearchProvider = {
  search: searchMarketplaceItems,
};

function publicVehicleToItem(vehicle: VehicleRow, imageUrl: string | null): MarketplaceItem {
  return {
    id: `vehicle-${vehicle.id}`, vehicleId: vehicle.id, title: vehicle.title, make: vehicle.make, model: vehicle.model,
    year: vehicle.year, mileageKm: vehicle.mileage_km, city: vehicle.city, condition: vehicle.condition,
    fuel: vehicle.fuel_type, transmission: vehicle.transmission, bodyType: vehicle.body_type, exteriorColor: vehicle.exterior_color,
    imageUrl, images: imageUrl ? [{ id: `cover-${vehicle.id}`, url: imageUrl, isCover: true, sortOrder: 0 }] : [], status: "upcoming",
    startsAt: vehicle.created_at, endsAt: vehicle.created_at, currentBid: 0, startingBid: 0, nextMinimumBid: 0,
    bidCount: 0, participantCount: 0, reservationAmount: 0, reserveMet: false,
    descriptionAr: vehicle.description_ar, descriptionEn: vehicle.description_en, features: vehicle.features ?? [],
    engineSize: vehicle.engine_size, engineSizeUnit: vehicle.engine_size_unit, enginePowerHp: vehicle.engine_power_hp,
    regionalSpecs: vehicle.regional_specs, serviceHistory: vehicle.service_history, accidentHistory: vehicle.accident_history,
    paintStatus: vehicle.paint_status, chassisStatus: vehicle.chassis_status, engineStatus: vehicle.engine_status,
    gearboxStatus: vehicle.gearbox_status, seller: { display_name: "معلومات البائع غير منشورة", seller_type: null, city: vehicle.city }, createdAt: vehicle.created_at,
  };
}

export const marketplaceService = {
  async list(client: AppSupabaseClient, filters: MarketplaceFilters): Promise<MarketplaceResult> {
    const sessions = await auctionRepository.listByStatus(client, [...DISCOVERY_STATUSES]);
    const candidates = sessions.slice(0, 240);
    const items = await mapWithConcurrency(candidates, 8, async (session) => roomToMarketplaceItem(await bidRepository.getRoom(client, session.id)));
    // Keep discovery independent from the search strategy. A future semantic/AI
    // provider can implement this contract without changing repositories or UI.
    const showcaseItems = isShowcaseDataEnabled() ? createDemoMarketplaceItems() : [];
    const inventory = showcaseItems.length
      ? [...showcaseItems, ...items.filter((item) => !showcaseItems.some((demo) => demo.id === item.id || demo.vehicleId === item.vehicleId))]
      : items;
    const filtered = structuredMarketplaceSearch.search(inventory, filters);
    const start = (filters.page - 1) * filters.pageSize;
    return {
      items: filtered.slice(start, start + filters.pageSize), total: filtered.length,
      page: filters.page, pageSize: filters.pageSize, hasMore: start + filters.pageSize < filtered.length,
      suggestions: [...new Set(inventory.flatMap((item) => [item.make, item.model, item.city]))].filter(Boolean).slice(0, 40),
    };
  },

  async landing(client: AppSupabaseClient) {
    const base: MarketplaceFilters = { query: "", make: "", model: "", city: "", condition: "", fuel: "", transmission: "", bodyType: "", status: "all", sort: "ending-soon", page: 1, pageSize: 120 };
    const result = await this.list(client, base);
    const all = result.items;
    const showcaseOrder = new Map(["demo-auction-001", "demo-auction-002", "demo-auction-003", "demo-auction-004"].map((id, index) => [id, index]));
    const live = all.filter((item) => item.status === "live").sort((a, b) => {
      const aRank = showcaseOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const bRank = showcaseOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return aRank - bRank || Date.parse(a.endsAt) - Date.parse(b.endsAt);
    });
    const liveCards = live.slice(0, 4);
    const liveIds = new Set(liveCards.map((item) => item.id));
    const endingSoon = [...live].filter((item) => !liveIds.has(item.id)).sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt)).slice(0, 4);
    const primaryIds = new Set([...liveCards, ...endingSoon].map((item) => item.id));
    const featured = [...all].filter((item) => !primaryIds.has(item.id)).sort((a, b) => (b.bidCount + b.participantCount) - (a.bidCount + a.participantCount)).slice(0, 4);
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

  async getVehicle(client: AppSupabaseClient, vehicleId: string): Promise<MarketplaceItem | null> {
    const demo = isShowcaseDataEnabled() ? demoMarketplace.getVehicle(vehicleId) : null;
    if (demo) return demo;
    const session = await auctionRepository.listOpenForVehicle(client, vehicleId);
    if (session) {
      try { return roomToMarketplaceItem(await bidRepository.getRoom(client, session.id)); } catch { /* public listed fallback below */ }
    }
    const vehicle = await vehicleRepository.getById(client, vehicleId);
    if (!vehicle) return null;
    const media = await vehicleMediaRepository.listByVehicle(client, vehicleId);
    const images = media.filter((item) => item.media_type === "image");
    const video = media.find((item) => item.media_type === "video");
    const cover = images.find((item) => item.is_cover) ?? images[0];
    const item = publicVehicleToItem(vehicle, cover?.url ?? null);
    item.images = images.map((entry) => ({ id: entry.id, url: entry.url, isCover: entry.is_cover, sortOrder: entry.sort_order, category: entry.media_category === "other" ? undefined : entry.media_category }));
    item.videoUrl = video?.url;
    return item;
  },
};
