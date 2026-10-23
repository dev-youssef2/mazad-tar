import type { AppSupabaseClient } from "@/lib/supabase/types";
import { refundRepository } from "@/repositories/refund-repository";
import type { RefundRequest } from "@/repositories/refund-repository";
import { newIdempotencyKey } from "@/lib/idempotency";
import { userFacingError } from "@/lib/errors/user-facing-error";

/**
 * Manual refund only.
 * refund_available → request → admin release wallet via wallet_release.
 * Legacy release_auction_participation removed.
 */
export const refundService = {
  async listMine(client: AppSupabaseClient, userId: string) {
    return refundRepository.listByUser(client, userId);
  },

  async listRequested(client: AppSupabaseClient) {
    return refundRepository.listByStatus(client, "requested");
  },

  async request(
    client: AppSupabaseClient,
    participationId: string,
    note = "",
    idempotencyKey?: string,
  ): Promise<RefundRequest> {
    const { data, error } = await client.rpc("request_refund", {
      p_participation_id: participationId,
      p_note: note,
      p_idempotency_key: idempotencyKey ?? newIdempotencyKey("refund_req"),
    });
    if (error) {
      if (error.message.includes("refund_not_available")) {
        throw new Error("الاسترداد غير متاح لهذه المشاركة");
      }
      if (error.message.includes("refund_already_requested")) {
        throw new Error("طلب استرداد قيد المعالجة بالفعل");
      }
      throw new Error(userFacingError(error, "تعذر إرسال طلب الاسترداد الآن. حاول مرة ثانية."));
    }
    return data as RefundRequest;
  },

  async adminProcess(
    client: AppSupabaseClient,
    refundId: string,
    action: "processing" | "completed" | "rejected",
    note = "",
    idempotencyKey?: string,
  ): Promise<RefundRequest> {
    const { data, error } = await client.rpc("admin_process_refund", {
      p_refund_id: refundId,
      p_action: action,
      p_note: note,
      p_idempotency_key:
        idempotencyKey ?? newIdempotencyKey(`refund_${action}`),
    });
    if (error) throw new Error(userFacingError(error, "تعذر تحديث طلب الاسترداد الآن. حاول مرة ثانية."));
    return data as RefundRequest;
  },
};
