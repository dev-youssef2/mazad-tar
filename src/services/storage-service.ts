import { STORAGE_BUCKETS } from "@/lib/constants";
import type { AppSupabaseClient } from "@/lib/supabase/types";

function extFromName(name: string) {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase() : "bin";
}

export const storageService = {
  buckets: STORAGE_BUCKETS,

  vehicleImagePath(userId: string, vehicleId: string, fileName: string) {
    const safe = fileName.replace(/[^\w.\-]+/g, "_");
    return `${userId}/${vehicleId}/${Date.now()}-${safe}`;
  },

  vehicleDocumentPath(userId: string, vehicleId: string, fileName: string) {
    const safe = fileName.replace(/[^\w.\-]+/g, "_");
    return `${userId}/${vehicleId}/${Date.now()}-${safe}`;
  },

  async uploadVehicleImage(
    client: AppSupabaseClient,
    userId: string,
    vehicleId: string,
    file: File,
  ) {
    const path = this.vehicleImagePath(userId, vehicleId, file.name);
    const { error } = await client.storage
      .from(STORAGE_BUCKETS.vehicleImages)
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type || `image/${extFromName(file.name)}`,
      });
    if (error) throw error;
    const { data } = client.storage
      .from(STORAGE_BUCKETS.vehicleImages)
      .getPublicUrl(path);
    return { path, publicUrl: data.publicUrl };
  },

  async uploadVehicleDocument(
    client: AppSupabaseClient,
    userId: string,
    vehicleId: string,
    file: File,
  ) {
    const path = this.vehicleDocumentPath(userId, vehicleId, file.name);
    const { error } = await client.storage
      .from(STORAGE_BUCKETS.vehicleDocuments)
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type || "application/octet-stream",
      });
    if (error) throw error;
    return { path };
  },
};
