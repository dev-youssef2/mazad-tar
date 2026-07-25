import type { AppSupabaseClient } from "@/lib/supabase/types";
import type { DocType, Tables } from "@/types/database";

export type VehicleDocument = Tables<"vehicle_documents">;

export const vehicleDocumentRepository = {
  async listByVehicle(
    client: AppSupabaseClient,
    vehicleId: string,
  ): Promise<VehicleDocument[]> {
    const { data, error } = await client
      .from("vehicle_documents")
      .select("*")
      .eq("vehicle_id", vehicleId)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as VehicleDocument[];
  },

  async insert(
    client: AppSupabaseClient,
    row: {
      vehicle_id: string;
      uploaded_by: string;
      doc_type: DocType;
      url: string;
      file_name: string;
    },
  ): Promise<VehicleDocument> {
    const { data, error } = await client
      .from("vehicle_documents")
      .insert(row)
      .select("*")
      .single();
    if (error) throw error;
    return data as VehicleDocument;
  },

  async delete(client: AppSupabaseClient, id: string) {
    const { error } = await client
      .from("vehicle_documents")
      .delete()
      .eq("id", id);
    if (error) throw error;
  },
};
