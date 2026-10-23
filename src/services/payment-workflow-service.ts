import type { AppSupabaseClient } from "@/lib/supabase/types";
import { paymentRepository } from "@/repositories/payment-repository";
import type { PaymentKind } from "@/domain/status";
import type { AuctionSessionRow } from "@/repositories/auction-repository";
import { newIdempotencyKey } from "@/lib/idempotency";
import { userFacingError } from "@/lib/errors/user-facing-error";

/**
 * Strict payment order:
 * waiting_initial_payment → initial paid → waiting_remaining_payment
 * → remaining paid → waiting_ownership_transfer
 * Fees included in totals at admin price approval (DB).
 */
export const paymentWorkflowService = {
  async listForSession(client: AppSupabaseClient, sessionId: string) {
    return paymentRepository.listBySession(client, sessionId);
  },

  async listForPayer(client: AppSupabaseClient, payerId: string) {
    return paymentRepository.listByPayer(client, payerId);
  },

  splitAmounts(totalDue: number, initialPercent = 30) {
    const pct = Number(initialPercent) || 30;
    const initial = round2((totalDue * pct) / 100);
    const remaining = round2(totalDue - initial);
    return { initial, remaining, percent: pct };
  },

  async markPaymentReceived(
    client: AppSupabaseClient,
    sessionId: string,
    kind: PaymentKind,
    amount?: number | null,
    note = "",
    idempotencyKey?: string,
  ) {
    const { data, error } = await client.rpc("admin_mark_payment_received", {
      p_session_id: sessionId,
      p_payment_kind: kind,
      p_amount: amount ?? null,
      p_note: note,
      p_idempotency_key: idempotencyKey ?? newIdempotencyKey(`pay_${kind}`),
    });
    if (error) throw mapError(error.message);
    return data;
  },

  async markOwnershipTransferred(
    client: AppSupabaseClient,
    sessionId: string,
    note = "",
    idempotencyKey?: string,
  ): Promise<AuctionSessionRow> {
    const { data, error } = await client.rpc(
      "admin_mark_ownership_transferred",
      {
        p_session_id: sessionId,
        p_note: note,
        p_idempotency_key:
          idempotencyKey ?? newIdempotencyKey("ownership"),
      },
    );
    if (error) throw mapError(error.message);
    return data as AuctionSessionRow;
  },

  async markDelivered(
    client: AppSupabaseClient,
    sessionId: string,
    note = "",
    idempotencyKey?: string,
  ): Promise<AuctionSessionRow> {
    const { data, error } = await client.rpc("admin_mark_vehicle_delivered", {
      p_session_id: sessionId,
      p_note: note,
      p_idempotency_key: idempotencyKey ?? newIdempotencyKey("deliver"),
    });
    if (error) throw mapError(error.message);
    return data as AuctionSessionRow;
  },

  async forfeitBuyer(
    client: AppSupabaseClient,
    sessionId: string,
    note = "",
    idempotencyKey?: string,
  ): Promise<AuctionSessionRow> {
    const { data, error } = await client.rpc("admin_forfeit_buyer", {
      p_session_id: sessionId,
      p_note: note,
      p_idempotency_key: idempotencyKey ?? newIdempotencyKey("forfeit"),
    });
    if (error) throw mapError(error.message);
    return data as AuctionSessionRow;
  },
};

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function mapError(message: string): Error {
  if (message.includes("forbidden")) return new Error("غير مصرح");
  if (message.includes("payment_not_found"))
    return new Error("سجل الدفع غير موجود");
  if (message.includes("illegal_payment_step"))
    return new Error("ترتيب الدفع غير صالح");
  if (message.includes("initial_not_paid"))
    return new Error("الدفعة الأولى غير مسددة");
  if (message.includes("remaining_not_paid"))
    return new Error("المتبقي غير مسدد");
  if (message.includes("ownership_not_transferred"))
    return new Error("لم يُسجَّل نقل الملكية بعد");
  if (message.includes("price_not_approved"))
    return new Error("السعر غير معتمد من الإدارة");
  if (message.includes("illegal_transition"))
    return new Error("انتقال حالة غير مسموح");
  return new Error(userFacingError(message, "تعذر تحديث خطوة الدفع الآن. حاول مرة ثانية."));
}
