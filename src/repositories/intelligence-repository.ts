import type { AppSupabaseClient } from "@/lib/supabase/types";
import type { MarketplaceItem } from "@/domain/marketplace";
import { marketplaceService } from "@/services/marketplace-service";
import { vehicleRepository } from "@/repositories/vehicle-repository";
import { bidRepository } from "@/repositories/bid-repository";

type MarketSnapshot = {
  items: MarketplaceItem[];
  sold: Array<{ id: string; title: string; make: string; model: string; year: number; city: string }>;
};

let snapshotCache: { expiresAt: number; value: Promise<MarketSnapshot> } | null = null;

export const intelligenceRepository = {
  async getMarketSnapshot(client: AppSupabaseClient): Promise<MarketSnapshot> {
    if (snapshotCache && snapshotCache.expiresAt > Date.now()) return snapshotCache.value;
    const value = Promise.all([
      marketplaceService.landing(client),
      vehicleRepository.listPublic(client, 100),
    ]).then(([market, vehicles]) => ({
      items: market.all,
      sold: vehicles.filter((vehicle) => vehicle.status === "sold").map((vehicle) => ({ id: vehicle.id, title: vehicle.title, make: vehicle.make, model: vehicle.model, year: vehicle.year, city: vehicle.city })),
    })).catch((error) => { snapshotCache = null; throw error; });
    snapshotCache = { expiresAt: Date.now() + 5 * 60_000, value };
    return value;
  },

  async getExtendedVehicleEvidence(client: AppSupabaseClient, item: MarketplaceItem) {
    const [vehicle, room] = await Promise.all([
      vehicleRepository.getById(client, item.vehicleId).catch(() => null),
      item.id.startsWith("vehicle-") ? Promise.resolve(null) : bidRepository.getRoom(client, item.id).catch(() => null),
    ]);
    return {
      ownersCount: vehicle?.owners_count ?? null,
      registrationExpiry: vehicle?.registration_expiry ?? null,
      hasWarranty: vehicle?.has_warranty ?? null,
      warrantyDetails: vehicle?.warranty_details ?? null,
      auctionCount: vehicle?.auction_count ?? null,
      bidTimestamps: room?.bids.map((bid) => bid.created_at) ?? [],
      verification: {
        // Published inspection values are useful evidence, but completeness is
        // not proof of verification. Every state remains unknown until a
        // dedicated, published verification source exists.
        inspectionVerified: undefined,
        ownershipDocumentsVerified: undefined,
        vinVerified: undefined,
        readyForTransfer: undefined,
      },
    };
  },
};
