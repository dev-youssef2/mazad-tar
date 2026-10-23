import type { AppSupabaseClient } from "@/lib/supabase/types";
import type { Tables } from "@/types/database";
import type { MediaType } from "@/types/database";
import type { VehicleMediaCategory } from "@/lib/vehicle-constants";

export type VehicleMedia = Tables<"vehicle_media">;

export const vehicleMediaRepository = {
  async listByVehicle(
    client: AppSupabaseClient,
    vehicleId: string,
  ): Promise<VehicleMedia[]> {
    const { data, error } = await client
      .from("vehicle_media")
      .select("*")
      .eq("vehicle_id", vehicleId)
      .order("sort_order", { ascending: true });
    if (error) throw error;
    return (data ?? []) as VehicleMedia[];
  },

  async insert(
    client: AppSupabaseClient,
    row: {
      vehicle_id: string;
      url: string;
      sort_order: number;
      is_cover: boolean;
      media_type: MediaType;
      media_category: VehicleMediaCategory;
    },
  ): Promise<VehicleMedia> {
    const { data, error } = await client
      .from("vehicle_media")
      .insert(row)
      .select("*")
      .single();
    if (error) throw error;
    return data as VehicleMedia;
  },

  async delete(client: AppSupabaseClient, id: string) {
    const { error } = await client.from("vehicle_media").delete().eq("id", id);
    if (error) throw error;
  },

  async setCover(client: AppSupabaseClient, vehicleId: string, mediaId: string) {
    const { error: clearError } = await client
      .from("vehicle_media")
      .update({ is_cover: false })
      .eq("vehicle_id", vehicleId);
    if (clearError) throw clearError;
    const { error } = await client
      .from("vehicle_media")
      .update({ is_cover: true })
      .eq("id", mediaId)
      .eq("vehicle_id", vehicleId)
      .eq("media_type", "image");
    if (error) throw error;
  },

  async reorder(
    client: AppSupabaseClient,
    orderedIds: string[],
  ) {
    for (let i = 0; i < orderedIds.length; i++) {
      const { error } = await client
        .from("vehicle_media")
        .update({ sort_order: i })
        .eq("id", orderedIds[i]);
      if (error) throw error;
    }
  },
};
