import type { AppSupabaseClient } from "@/lib/supabase/types";

export type SettlementEvent = {
  id: string;
  auction_session_id: string | null;
  participation_id: string | null;
  event_type: string;
  from_status: string | null;
  to_status: string | null;
  actor_id: string | null;
  idempotency_key: string | null;
  payload: Record<string, unknown>;
  created_at: string;
};

export const settlementEventRepository = {
  async listBySession(
    client: AppSupabaseClient,
    sessionId: string,
  ): Promise<SettlementEvent[]> {
    const { data, error } = await client
      .from("settlement_events")
      .select("*")
      .eq("auction_session_id", sessionId)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as SettlementEvent[];
  },
};
