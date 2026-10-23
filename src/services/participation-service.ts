import { participationRepository } from "@/repositories/participation-repository";
import type { AuctionParticipation } from "@/types/database";
import type { AppSupabaseClient } from "@/lib/supabase/types";
import { newIdempotencyKey } from "@/lib/idempotency";
import { userFacingError } from "@/lib/errors/user-facing-error";

/**
 * Deposit participation: reserve only via join RPC.
 * Release only via refund completion (wallet_release).
 * Capture/forfeit via settlement RPCs.
 */
export const participationService = {
  async listHoldingDeposits(client: AppSupabaseClient, userId: string) {
    return participationRepository.listActiveByUser(client, userId);
  },

  async listActive(client: AppSupabaseClient, userId: string) {
    return this.listHoldingDeposits(client, userId);
  },

  async joinSession(
    client: AppSupabaseClient,
    sessionId: string,
    idempotencyKey?: string,
  ): Promise<AuctionParticipation> {
    const { data, error } = await client.rpc("join_auction_session", {
      p_session_id: sessionId,
      p_idempotency_key: idempotencyKey ?? newIdempotencyKey("join"),
    });
    if (error) {
      if (error.message.includes("insufficient_available")) {
        throw new Error("الرصيد المتاح غير كافٍ للعربون المطلوب");
      }
      if (error.message.includes("already_joined")) {
        throw new Error("أنت مشارك بالفعل في هذا المزاد");
      }
      if (error.message.includes("session_not_joinable")) {
        throw new Error("لا يمكن الانضمام لهذه الجلسة الآن");
      }
      if (error.message.includes("seller_cannot_join")) {
        throw new Error("لا يمكن للبائع المشاركة في مزاد سيارته");
      }
      throw new Error(userFacingError(error, "تعذر الانضمام إلى المزاد الآن. حاول مرة ثانية."));
    }
    return data as AuctionParticipation;
  },
};
