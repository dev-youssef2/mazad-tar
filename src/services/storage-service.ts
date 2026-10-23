import { STORAGE_BUCKETS } from "@/lib/constants";
import type { AppSupabaseClient } from "@/lib/supabase/types";
import { userFacingError } from "@/lib/errors/user-facing-error";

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
    if (error) throw new Error(userFacingError(error, "تعذر رفع الصورة الآن. حاول مرة ثانية."));
    const { data } = client.storage
      .from(STORAGE_BUCKETS.vehicleImages)
      .getPublicUrl(path);
    return { path, publicUrl: data.publicUrl };
  },

  async uploadVehicleVideo(
    client: AppSupabaseClient,
    userId: string,
    vehicleId: string,
    file: File,
    contentType: "video/mp4" | "video/webm",
  ) {
    const path = this.vehicleImagePath(userId, vehicleId, file.name);
    const { error } = await client.storage
      .from(STORAGE_BUCKETS.vehicleMedia)
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType,
      });
    if (error) throw new Error(userFacingError(error, "تعذر رفع الفيديو الآن. حاول مرة ثانية."));
    const { data } = client.storage
      .from(STORAGE_BUCKETS.vehicleMedia)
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
    if (error) throw new Error(userFacingError(error, "تعذر رفع المستند الآن. حاول مرة ثانية."));
    return { path };
  },
};
