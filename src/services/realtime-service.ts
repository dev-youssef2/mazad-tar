import type { RealtimeChannel } from "@supabase/supabase-js";
import type { AppSupabaseClient } from "@/lib/supabase/types";

/** Realtime preparation — not wired to UI in Phase 2B. */
export const realtimeService = {
  subscribeAuctionSession(
    client: AppSupabaseClient,
    sessionId: string,
    onChange: (payload: unknown) => void,
  ): RealtimeChannel {
    return client
      .channel(`auction_session:${sessionId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "auction_sessions",
          filter: `id=eq.${sessionId}`,
        },
        onChange,
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "bids",
          filter: `auction_session_id=eq.${sessionId}`,
        },
        onChange,
      )
      .subscribe();
  },

  subscribeWallet(
    client: AppSupabaseClient,
    userId: string,
    onChange: (payload: unknown) => void,
  ): RealtimeChannel {
    return client
      .channel(`wallet:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "wallets",
          filter: `user_id=eq.${userId}`,
        },
        onChange,
      )
      .subscribe();
  },

  subscribeNotifications(
    client: AppSupabaseClient,
    userId: string,
    onChange: (payload: unknown) => void,
  ): RealtimeChannel {
    return client
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        onChange,
      )
      .subscribe();
  },

  unsubscribe(channel: RealtimeChannel) {
    return channel.unsubscribe();
  },
};
