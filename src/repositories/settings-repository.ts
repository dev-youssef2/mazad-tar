import type { AppSupabaseClient } from "@/lib/supabase/types";
import { SETTINGS_FALLBACKS } from "@/domain/settings";

export const settingsRepository = {
  async getNumeric(
    client: AppSupabaseClient,
    key: string,
    fallback?: number,
  ): Promise<number> {
    const { data, error } = await client
      .from("platform_settings")
      .select("value_numeric")
      .eq("key", key)
      .maybeSingle();
    if (error) throw error;
    if (data?.value_numeric != null) return Number(data.value_numeric);
    if (fallback != null) return fallback;
    const fb = (SETTINGS_FALLBACKS as Record<string, number>)[key];
    return fb ?? 0;
  },

  async getDefaultDeposit(client: AppSupabaseClient): Promise<number> {
    return this.getNumeric(
      client,
      "default_deposit_sar",
      SETTINGS_FALLBACKS.default_deposit_sar,
    );
  },

  async list(client: AppSupabaseClient) {
    const { data, error } = await client.from("platform_settings").select("*");
    if (error) throw error;
    return data ?? [];
  },
};
