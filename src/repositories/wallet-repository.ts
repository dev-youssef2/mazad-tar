import type { Wallet } from "@/types/database";
import type { AppSupabaseClient } from "@/lib/supabase/types";

export const walletRepository = {
  async getByUserId(
    client: AppSupabaseClient,
    userId: string,
  ): Promise<Wallet | null> {
    const { data, error } = await client
      .from("wallets")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    return data as Wallet | null;
  },

  async listTransactions(client: AppSupabaseClient, userId: string, limit = 50) {
    const { data, error } = await client
      .from("wallet_transactions")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data ?? [];
  },
};
