import type { AppSupabaseClient } from "@/lib/supabase/types";

export const storageFeeRepository = {
  async getActiveRule(client: AppSupabaseClient) {
    const { data, error } = await client
      .from("storage_fee_rules")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  async listAccruals(client: AppSupabaseClient, vehicleId: string) {
    const { data, error } = await client
      .from("storage_fee_accruals")
      .select("*")
      .eq("vehicle_id", vehicleId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
};
