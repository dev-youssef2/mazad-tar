import type { AppSupabaseClient } from "@/lib/supabase/types";
import type { PaymentKind } from "@/domain/status";

export type SettlementPayment = {
  id: string;
  auction_session_id: string;
  payer_id: string;
  payment_kind: PaymentKind;
  amount_due: number;
  amount_received: number;
  status: string;
  due_at: string | null;
  paid_at: string | null;
  marked_by: string | null;
  note: string;
  created_at: string;
  updated_at: string;
};

export const paymentRepository = {
  async listBySession(
    client: AppSupabaseClient,
    sessionId: string,
  ): Promise<SettlementPayment[]> {
    const { data, error } = await client
      .from("settlement_payments")
      .select("*")
      .eq("auction_session_id", sessionId)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as SettlementPayment[];
  },

  async listByPayer(
    client: AppSupabaseClient,
    payerId: string,
  ): Promise<SettlementPayment[]> {
    const { data, error } = await client
      .from("settlement_payments")
      .select("*")
      .eq("payer_id", payerId)
      .order("due_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as SettlementPayment[];
  },
};
