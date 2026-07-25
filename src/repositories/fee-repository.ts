import type { AppSupabaseClient } from "@/lib/supabase/types";
import type { FeeConfig } from "@/domain/fees";

export const feeRepository = {
  async listActive(client: AppSupabaseClient): Promise<FeeConfig[]> {
    const { data, error } = await client
      .from("fee_configs")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });
    if (error) throw error;
    return (data ?? []) as FeeConfig[];
  },

  async listAll(client: AppSupabaseClient): Promise<FeeConfig[]> {
    const { data, error } = await client
      .from("fee_configs")
      .select("*")
      .order("sort_order", { ascending: true });
    if (error) throw error;
    return (data ?? []) as FeeConfig[];
  },

  async getByCode(
    client: AppSupabaseClient,
    code: string,
  ): Promise<FeeConfig | null> {
    const { data, error } = await client
      .from("fee_configs")
      .select("*")
      .eq("code", code)
      .maybeSingle();
    if (error) throw error;
    return data as FeeConfig | null;
  },

  async saveLineItems(
    client: AppSupabaseClient,
    sessionId: string,
    lines: Array<{
      fee_code: string;
      applies_to: string;
      base_amount: number;
      calculated_amount: number;
      meta?: Record<string, unknown>;
    }>,
  ) {
    if (!lines.length) return;
    await client.from("fee_line_items").delete().eq("auction_session_id", sessionId);
    const { error } = await client.from("fee_line_items").insert(
      lines.map((l) => ({
        auction_session_id: sessionId,
        fee_code: l.fee_code,
        applies_to: l.applies_to,
        base_amount: l.base_amount,
        calculated_amount: l.calculated_amount,
        meta: l.meta ?? {},
      })),
    );
    if (error) throw error;
  },
};
