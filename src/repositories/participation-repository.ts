import type { AuctionParticipation } from "@/types/database";
import type { AppSupabaseClient } from "@/lib/supabase/types";
import { isDepositHoldingStatus } from "@/domain/status";

export type ParticipationRow = AuctionParticipation & {
  deposit_label?: string;
};

export const participationRepository = {
  async listActiveByUser(
    client: AppSupabaseClient,
    userId: string,
  ): Promise<ParticipationRow[]> {
    const { data, error } = await client
      .from("auction_participations")
      .select("*")
      .eq("user_id", userId)
      .in("status", [
        "reserved",
        "waiting_seller_approval",
        "waiting_payment",
        "waiting_ownership_transfer",
      ]);
    if (error) throw error;
    return (data ?? []) as ParticipationRow[];
  },

  async countActiveByUser(
    client: AppSupabaseClient,
    userId: string,
  ): Promise<number> {
    const rows = await this.listActiveByUser(client, userId);
    return rows.filter((r) => isDepositHoldingStatus(r.status)).length;
  },

  async sumReservedByUser(
    client: AppSupabaseClient,
    userId: string,
  ): Promise<number> {
    const rows = await this.listActiveByUser(client, userId);
    return rows
      .filter((r) => isDepositHoldingStatus(r.status))
      .reduce((s, r) => s + Number(r.reserved_amount), 0);
  },

  async getForSession(
    client: AppSupabaseClient,
    userId: string,
    sessionId: string,
  ): Promise<ParticipationRow | null> {
    const { data, error } = await client
      .from("auction_participations")
      .select("*")
      .eq("user_id", userId)
      .eq("auction_session_id", sessionId)
      .maybeSingle();
    if (error) throw error;
    return data as ParticipationRow | null;
  },

  async listBySession(
    client: AppSupabaseClient,
    sessionId: string,
  ): Promise<ParticipationRow[]> {
    const { data, error } = await client
      .from("auction_participations")
      .select("*")
      .eq("auction_session_id", sessionId);
    if (error) throw error;
    return (data ?? []) as ParticipationRow[];
  },
};
