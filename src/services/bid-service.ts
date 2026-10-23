import type { AppSupabaseClient } from "@/lib/supabase/types";
import { newIdempotencyKey } from "@/lib/idempotency";
import { bidRepository } from "@/repositories/bid-repository";
import { userFacingError } from "@/lib/errors/user-facing-error";

const BID_ERRORS: Array<[string, string]> = [
  ["not_authenticated", "سجّل الدخول للمزايدة"],
  ["auction_not_live", "المزاد غير مفتوح للمزايدة"],
  ["auction_not_started", "لم يبدأ المزاد بعد"],
  ["auction_ended", "انتهى وقت المزاد"],
  ["bidder_not_eligible", "حسابك غير مؤهل للمزايدة"],
  ["seller_cannot_bid", "لا يمكن للبائع المزايدة على سيارته"],
  ["deposit_not_reserved", "يجب حجز العربون قبل المزايدة"],
  ["deposit_below_required", "العربون المحجوز أقل من المطلوب"],
  ["bid_below_minimum", "قيمة المزايدة أقل من الحد التالي"],
];

function mapBidError(message: string): Error {
  const match = BID_ERRORS.find(([code]) => message.includes(code));
  return new Error(match?.[1] ?? userFacingError(message, "تعذر تسجيل المزايدة الآن. تحقق من القيمة وحاول مرة ثانية."));
}

export const bidService = {
  getRoom: bidRepository.getRoom,

  async placeBid(client: AppSupabaseClient, sessionId: string, amount: number, idempotencyKey = newIdempotencyKey("bid")) {
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("قيمة المزايدة غير صحيحة");
    try {
      return await bidRepository.placeAtomic(client, sessionId, amount, idempotencyKey);
    } catch (error) {
      throw mapBidError(error instanceof Error ? error.message : String(error));
    }
  },
};
