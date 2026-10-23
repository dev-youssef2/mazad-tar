import type { AppSupabaseClient } from "@/lib/supabase/types";
import { auctionLifecycleService } from "@/services/auction-lifecycle-service";
import { paymentWorkflowService } from "@/services/payment-workflow-service";
import { reauctionService } from "@/services/reauction-service";
import { refundService } from "@/services/refund-service";
import type { AuctionSessionRow } from "@/repositories/auction-repository";
import type { PaymentKind } from "@/domain/status";
import { newIdempotencyKey } from "@/lib/idempotency";
import { userFacingError } from "@/lib/errors/user-facing-error";

/**
 * Admin settlement facade — Phase 3.6 hardened.
 * Always pass/reuse idempotency keys for money operations.
 */
export const adminSettlementService = {
  scheduleAuction: auctionLifecycleService.schedule.bind(
    auctionLifecycleService,
  ),

  /** Winner derived from bids inside RPC */
  closeToSellerApproval: auctionLifecycleService.closeToSellerApproval.bind(
    auctionLifecycleService,
  ),

  async approvePrice(
    client: AppSupabaseClient,
    sessionId: string,
    note = "",
    idempotencyKey?: string,
  ): Promise<AuctionSessionRow> {
    const { data, error } = await client.rpc("admin_decide_price", {
      p_session_id: sessionId,
      p_decision: "approved",
      p_note: note,
      p_idempotency_key: idempotencyKey ?? newIdempotencyKey("price_ok"),
    });
    if (error) throw new Error(userFacingError(error, "تعذر اعتماد السعر الآن. حاول مرة ثانية."));
    return data as AuctionSessionRow;
  },

  async rejectPrice(
    client: AppSupabaseClient,
    sessionId: string,
    note = "",
    idempotencyKey?: string,
  ): Promise<AuctionSessionRow> {
    const { data, error } = await client.rpc("admin_decide_price", {
      p_session_id: sessionId,
      p_decision: "rejected",
      p_note: note,
      p_idempotency_key: idempotencyKey ?? newIdempotencyKey("price_no"),
    });
    if (error) throw new Error(userFacingError(error, "تعذر رفض السعر الآن. حاول مرة ثانية."));
    return data as AuctionSessionRow;
  },

  /** @deprecated use approvePrice — name kept for call-site clarity */
  approveSellerPrice(
    client: AppSupabaseClient,
    sessionId: string,
    note = "",
    key?: string,
  ) {
    return this.approvePrice(client, sessionId, note, key);
  },

  rejectSellerPrice(
    client: AppSupabaseClient,
    sessionId: string,
    note = "",
    key?: string,
  ) {
    return this.rejectPrice(client, sessionId, note, key);
  },

  markPaymentReceived(
    client: AppSupabaseClient,
    sessionId: string,
    kind: PaymentKind,
    amount?: number | null,
    note = "",
    key?: string,
  ) {
    return paymentWorkflowService.markPaymentReceived(
      client,
      sessionId,
      kind,
      amount,
      note,
      key,
    );
  },

  markOwnershipTransferred: paymentWorkflowService.markOwnershipTransferred.bind(
    paymentWorkflowService,
  ),

  markVehicleDelivered: paymentWorkflowService.markDelivered.bind(
    paymentWorkflowService,
  ),

  forfeitBuyer: paymentWorkflowService.forfeitBuyer.bind(
    paymentWorkflowService,
  ),

  enableReAuction: reauctionService.enable.bind(reauctionService),

  processRefund: refundService.adminProcess.bind(refundService),
};
