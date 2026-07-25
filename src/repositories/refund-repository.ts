import type { AppSupabaseClient } from "@/lib/supabase/types";
import type { RefundRequestStatus } from "@/domain/status";

export type RefundRequest = {
  id: string;
  user_id: string;
  participation_id: string;
  amount: number;
  status: RefundRequestStatus;
  user_note: string;
  admin_note: string;
  processed_by: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

export const refundRepository = {
  async listByUser(
    client: AppSupabaseClient,
    userId: string,
  ): Promise<RefundRequest[]> {
    const { data, error } = await client
      .from("refund_requests")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as RefundRequest[];
  },

  async listByStatus(
    client: AppSupabaseClient,
    status: RefundRequestStatus,
  ): Promise<RefundRequest[]> {
    const { data, error } = await client
      .from("refund_requests")
      .select("*")
      .eq("status", status)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as RefundRequest[];
  },

  async getById(
    client: AppSupabaseClient,
    id: string,
  ): Promise<RefundRequest | null> {
    const { data, error } = await client
      .from("refund_requests")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data as RefundRequest | null;
  },
};
