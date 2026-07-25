import type { AuctionSession, AuctionSessionStatus } from "@/types/database";
import type { AppSupabaseClient } from "@/lib/supabase/types";
import { isOpenDealStatus } from "@/domain/status";

export type AuctionSessionRow = AuctionSession & {
  highest_bidder_id?: string | null;
  highest_bid_amount?: number | null;
  seller_decision?: string | null;
  seller_decision_at?: string | null;
  seller_decision_note?: string | null;
  admin_price_status?: string;
  admin_price_note?: string | null;
  initial_payment_percent?: number;
  initial_payment_due_at?: string | null;
  remaining_payment_due_at?: string | null;
  ownership_transferred_at?: string | null;
  delivered_at?: string | null;
  failed_reason?: string | null;
  reauction_of_session_id?: string | null;
  reservation_amount: number;
  version?: number;
};

export const auctionRepository = {
  async listByStatus(
    client: AppSupabaseClient,
    statuses: AuctionSessionStatus[],
  ): Promise<AuctionSessionRow[]> {
    const { data, error } = await client
      .from("auction_sessions")
      .select("*")
      .in("status", statuses)
      .order("starts_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as AuctionSessionRow[];
  },

  async getById(
    client: AppSupabaseClient,
    id: string,
  ): Promise<AuctionSessionRow | null> {
    const { data, error } = await client
      .from("auction_sessions")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data as AuctionSessionRow | null;
  },

  async listOpenForVehicle(
    client: AppSupabaseClient,
    vehicleId: string,
  ): Promise<AuctionSessionRow | null> {
    const { data, error } = await client
      .from("auction_sessions")
      .select("*")
      .eq("vehicle_id", vehicleId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    const rows = (data ?? []) as AuctionSessionRow[];
    return rows.find((r) => isOpenDealStatus(r.status)) ?? null;
  },

  async listByVehicle(
    client: AppSupabaseClient,
    vehicleId: string,
  ): Promise<AuctionSessionRow[]> {
    const { data, error } = await client
      .from("auction_sessions")
      .select("*")
      .eq("vehicle_id", vehicleId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as AuctionSessionRow[];
  },
};
