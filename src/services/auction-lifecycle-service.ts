import type { AppSupabaseClient } from "@/lib/supabase/types";
import { auctionRepository } from "@/repositories/auction-repository";
import type { AuctionSessionRow } from "@/repositories/auction-repository";
import { newIdempotencyKey } from "@/lib/idempotency";
import { sessionStateMachine } from "@/domain/state-machine";
import { userFacingError } from "@/lib/errors/user-facing-error";

/**
 * Auction lifecycle — session status is SOT.
 * Mutations only via hardened Phase 3.6 RPCs.
 */
export const auctionLifecycleService = {
  stateMachine: sessionStateMachine,

  async getSession(client: AppSupabaseClient, sessionId: string) {
    return auctionRepository.getById(client, sessionId);
  },

  async listOpenForVehicle(client: AppSupabaseClient, vehicleId: string) {
    return auctionRepository.listOpenForVehicle(client, vehicleId);
  },

  async schedule(
    client: AppSupabaseClient,
    input: {
      vehicleId: string;
      startsAt: string;
      endsAt: string;
      startingBid: number;
      reservationAmount?: number | null;
      minIncrement?: number;
      reauctionOfSessionId?: string | null;
      idempotencyKey?: string;
    },
  ): Promise<AuctionSessionRow> {
    const { data, error } = await client.rpc("admin_schedule_auction", {
      p_vehicle_id: input.vehicleId,
      p_starts_at: input.startsAt,
      p_ends_at: input.endsAt,
      p_starting_bid: input.startingBid,
      p_reservation_amount: input.reservationAmount ?? null,
      p_min_increment: input.minIncrement ?? 100,
      p_reauction_of_session_id: input.reauctionOfSessionId ?? null,
      p_idempotency_key: input.idempotencyKey ?? newIdempotencyKey("schedule"),
    });
    if (error) throw mapRpcError(error.message);
    return data as AuctionSessionRow;
  },

  /**
   * Close live auction using highest bid from bids table (validated in RPC).
   * Does NOT accept manual winner/amount from client.
   */
  async closeToSellerApproval(
    client: AppSupabaseClient,
    sessionId: string,
    idempotencyKey?: string,
  ): Promise<AuctionSessionRow> {
    const { data, error } = await client.rpc(
      "close_auction_to_seller_approval",
      {
        p_session_id: sessionId,
        p_idempotency_key: idempotencyKey ?? newIdempotencyKey("close"),
      },
    );
    if (error) throw mapRpcError(error.message);
    return data as AuctionSessionRow;
  },

  async configureRules(
    client: AppSupabaseClient,
    sessionId: string,
    rules: { reservePrice?: number | null; extensionWindowSeconds?: number; extensionSeconds?: number; maxExtensions?: number },
  ): Promise<AuctionSessionRow> {
    const { data, error } = await client.rpc("admin_configure_auction_rules", {
      p_session_id: sessionId,
      p_reserve_price: rules.reservePrice ?? null,
      p_extension_window_seconds: rules.extensionWindowSeconds ?? null,
      p_extension_seconds: rules.extensionSeconds ?? null,
      p_max_extensions: rules.maxExtensions ?? null,
    });
    if (error) throw mapRpcError(error.message);
    return data as AuctionSessionRow;
  },
};

function mapRpcError(message: string): Error {
  const map: Record<string, string> = {
    forbidden: "غير مصرح",
    session_not_found: "الجلسة غير موجودة",
    vehicle_not_found: "السيارة غير موجودة",
    vehicle_not_schedulable: "السيارة غير جاهزة للجدولة",
    open_session_exists: "توجد جلسة صفقة مفتوحة لهذه السيارة",
    no_valid_bids: "لا توجد مزايدات صالحة",
    winner_not_participating: "الفائز ليس لديه عربون محجوز",
    illegal_transition: "انتقال حالة غير مسموح",
  };
  for (const [k, v] of Object.entries(map)) {
    if (message.includes(k)) return new Error(v);
  }
  return new Error(userFacingError(message, "تعذر تحديث المزاد الآن. حاول مرة ثانية."));
}
