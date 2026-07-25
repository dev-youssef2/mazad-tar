import type { AppSupabaseClient } from "@/lib/supabase/types";

export const favoritesRepository = {
  async listVehicleIds(
    client: AppSupabaseClient,
    userId: string,
  ): Promise<string[]> {
    const { data, error } = await client
      .from("favorites")
      .select("vehicle_id")
      .eq("user_id", userId);
    if (error) throw error;
    return ((data ?? []) as Array<{ vehicle_id: string }>).map(
      (r) => r.vehicle_id,
    );
  },

  async add(client: AppSupabaseClient, userId: string, vehicleId: string) {
    const { error } = await client.from("favorites").upsert({
      user_id: userId,
      vehicle_id: vehicleId,
    });
    if (error) throw error;
  },

  async remove(client: AppSupabaseClient, userId: string, vehicleId: string) {
    const { error } = await client
      .from("favorites")
      .delete()
      .eq("user_id", userId)
      .eq("vehicle_id", vehicleId);
    if (error) throw error;
  },
};
