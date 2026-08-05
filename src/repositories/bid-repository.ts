import type { AppSupabaseClient } from "@/lib/supabase/types";
import type { AuctionRoom, PlaceBidResult } from "@/domain/auction-room";

export const bidRepository = {
  async getRoom(client: AppSupabaseClient, sessionId: string): Promise<AuctionRoom> {
    const { data, error } = await client.rpc("get_auction_room", { p_session_id: sessionId });
    if (error) throw error;
    return data as AuctionRoom;
  },

  async placeAtomic(client: AppSupabaseClient, sessionId: string, amount: number, idempotencyKey: string): Promise<PlaceBidResult> {
    const { data, error } = await client.rpc("place_bid", {
      p_session_id: sessionId,
      p_amount: amount,
      p_idempotency_key: idempotencyKey,
    });
    if (error) throw error;
    return data as PlaceBidResult;
  },
};
