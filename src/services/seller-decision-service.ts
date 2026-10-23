import type { AppSupabaseClient } from "@/lib/supabase/types";
import type { AuctionSessionRow } from "@/repositories/auction-repository";
import { newIdempotencyKey } from "@/lib/idempotency";
import { userFacingError } from "@/lib/errors/user-facing-error";

/**
 * Seller accept → waiting_admin_price_approval (no payments yet).
 * Seller reject → auction_failed + refund_available.
 */
export const sellerDecisionService = {
  async decide(
    client: AppSupabaseClient,
    sessionId: string,
    decision: "accepted" | "rejected",
    note = "",
    idempotencyKey?: string,
  ): Promise<AuctionSessionRow> {
    const { data, error } = await client.rpc("seller_decide_auction", {
      p_session_id: sessionId,
      p_decision: decision,
      p_note: note,
      p_idempotency_key: idempotencyKey ?? newIdempotencyKey("seller"),
    });
    if (error) {
      if (error.message.includes("illegal_transition")) {
        throw new Error("لا يمكن اتخاذ هذا القرار في الحالة الحالية");
      }
      if (error.message.includes("forbidden")) {
        throw new Error("غير مصرح — بائع السيارة فقط");
      }
      throw new Error(userFacingError(error, "تعذر تسجيل قرارك الآن. حاول مرة ثانية."));
    }
    return data as AuctionSessionRow;
  },

  accept(
    client: AppSupabaseClient,
    sessionId: string,
    note = "",
    key?: string,
  ) {
    return this.decide(client, sessionId, "accepted", note, key);
  },

  reject(
    client: AppSupabaseClient,
    sessionId: string,
    note = "",
    key?: string,
  ) {
    return this.decide(client, sessionId, "rejected", note, key);
  },
};
