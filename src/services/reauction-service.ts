import type { AppSupabaseClient } from "@/lib/supabase/types";
import {
  vehicleRepository,
  type VehicleRow,
} from "@/repositories/vehicle-repository";
import { newIdempotencyKey } from "@/lib/idempotency";
import { userFacingError } from "@/lib/errors/user-facing-error";

export type ReauctionEligibility = {
  eligible: boolean;
  auctionCount: number;
  freeRemaining: number;
  reason?: string;
};

export const reauctionService = {
  evaluate(vehicle: VehicleRow): ReauctionEligibility {
    const auctionCount = Number(vehicle.auction_count ?? 0);
    const freeCount = Number(vehicle.free_reauction_count ?? 1);
    const used = Number(vehicle.free_reauctions_used ?? 0);
    const freeRemaining = Math.max(freeCount - used, 0);

    if (vehicle.status === "sold") {
      return {
        eligible: false,
        auctionCount,
        freeRemaining,
        reason: "vehicle_sold",
      };
    }

    if (vehicle.status === "unsold" || vehicle.reauction_eligible) {
      return { eligible: true, auctionCount, freeRemaining };
    }

    if (vehicle.status === "approved" && vehicle.reauction_eligible) {
      return { eligible: true, auctionCount, freeRemaining };
    }

    return {
      eligible: false,
      auctionCount,
      freeRemaining,
      reason: "not_marked_eligible",
    };
  },

  async enable(
    client: AppSupabaseClient,
    vehicleId: string,
    note = "",
    idempotencyKey?: string,
  ): Promise<VehicleRow> {
    const { data, error } = await client.rpc("admin_enable_reauction", {
      p_vehicle_id: vehicleId,
      p_note: note,
      p_idempotency_key: idempotencyKey ?? newIdempotencyKey("reauction"),
    });
    if (error) {
      if (error.message.includes("open_session_exists")) {
        throw new Error("توجد صفقة مفتوحة — أغلقها قبل إعادة المزاد");
      }
      if (error.message.includes("not_eligible_status")) {
        throw new Error("حالة السيارة لا تسمح بإعادة المزاد");
      }
      throw new Error(userFacingError(error, "تعذر تجهيز السيارة لإعادة المزاد الآن."));
    }
    return data as VehicleRow;
  },

  async getVehicle(client: AppSupabaseClient, vehicleId: string) {
    return vehicleRepository.getById(client, vehicleId);
  },
};
