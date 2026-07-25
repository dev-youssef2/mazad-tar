import type { AppSupabaseClient } from "@/lib/supabase/types";
import type { Tables } from "@/types/database";

export type AdminReviewLog = Tables<"admin_review_logs">;

export const adminReviewRepository = {
  async listByVehicle(
    client: AppSupabaseClient,
    vehicleId: string,
  ): Promise<AdminReviewLog[]> {
    const { data, error } = await client
      .from("admin_review_logs")
      .select("*")
      .eq("vehicle_id", vehicleId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as AdminReviewLog[];
  },

  async insert(
    client: AppSupabaseClient,
    row: {
      vehicle_id: string;
      admin_id: string;
      action: string;
      note?: string;
    },
  ) {
    const { error } = await client.from("admin_review_logs").insert({
      vehicle_id: row.vehicle_id,
      admin_id: row.admin_id,
      action: row.action,
      note: row.note ?? "",
    });
    if (error) throw error;
  },
};
