import {
  formToPayload,
  type VehicleFormValues,
  validateDraftBasics,
  validateForSubmit,
} from "@/lib/validation/vehicle";
import {
  MAX_DOC_SIZE_BYTES,
  MAX_IMAGE_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
  MAX_VEHICLE_IMAGES,
  ACCEPTED_DOC_TYPES,
  ACCEPTED_IMAGE_TYPES,
  ACCEPTED_VIDEO_TYPES,
} from "@/lib/vehicle-constants";
import { vehicleRepository, type VehicleRow } from "@/repositories/vehicle-repository";
import { vehicleMediaRepository } from "@/repositories/vehicle-media-repository";
import { vehicleDocumentRepository } from "@/repositories/vehicle-document-repository";
import { storageService } from "@/services/storage-service";
import type { AppSupabaseClient } from "@/lib/supabase/types";
import type { DocType } from "@/types/database";
import type { VehicleMediaCategory } from "@/lib/vehicle-constants";
import { userFacingError } from "@/lib/errors/user-facing-error";

export const vehicleService = {
  async getSellerVehicles(client: AppSupabaseClient, sellerId: string) {
    return vehicleRepository.listBySeller(client, sellerId);
  },

  async getSellerCounts(client: AppSupabaseClient, sellerId: string) {
    return vehicleRepository.countBySellerStatus(client, sellerId);
  },

  async getVehicleBundle(client: AppSupabaseClient, vehicleId: string) {
    const vehicle = await vehicleRepository.getById(client, vehicleId);
    if (!vehicle) return null;
    const [media, documents] = await Promise.all([
      vehicleMediaRepository.listByVehicle(client, vehicleId),
      vehicleDocumentRepository.listByVehicle(client, vehicleId),
    ]);
    return { vehicle, media, documents };
  },

  async ensureSellerProfile(client: AppSupabaseClient, userId: string) {
    const { data: profile } = await client
      .from("profiles")
      .select("is_seller, seller_type")
      .eq("id", userId)
      .maybeSingle();
    if (!profile) throw new Error("الملف الشخصي غير موجود");
    if (!profile.is_seller) {
      const { error } = await client
        .from("profiles")
        .update({ is_seller: true, seller_type: "individual" })
        .eq("id", userId);
      if (error) throw new Error(userFacingError(error, "تعذر تفعيل حساب البائع الآن. حاول مرة ثانية."));
    }
  },

  async saveDraft(
    client: AppSupabaseClient,
    userId: string,
    values: VehicleFormValues,
    vehicleId?: string,
  ): Promise<VehicleRow> {
    const errors = validateDraftBasics(values);
    if (Object.keys(errors).length) {
      throw new Error(errors.form || errors.vin || "تحقق من الحقول");
    }
    await this.ensureSellerProfile(client, userId);
    const payload = formToPayload(values);

    if (vehicleId) {
      const existing = await vehicleRepository.getById(client, vehicleId);
      if (!existing || existing.seller_id !== userId) {
        throw new Error("غير مصرح");
      }
      if (!["draft", "rejected"].includes(existing.status)) {
        throw new Error("لا يمكن تعديل هذه السيارة");
      }
      return vehicleRepository.update(client, vehicleId, {
        ...payload,
        status: existing.status === "rejected" ? "draft" : existing.status,
        rejection_reason: null,
      });
    }

    return vehicleRepository.create(client, {
      ...payload,
      seller_id: userId,
      status: "draft",
    });
  },

  async submitForReview(
    client: AppSupabaseClient,
    userId: string,
    values: VehicleFormValues,
    vehicleId: string,
  ): Promise<VehicleRow> {
    const media = await vehicleMediaRepository.listByVehicle(client, vehicleId);
    const docs = await vehicleDocumentRepository.listByVehicle(
      client,
      vehicleId,
    );
    const errors = validateForSubmit(
      values,
      media.filter((item) => item.media_type === "image").length,
      docs.map((d) => d.doc_type),
    );
    if (Object.keys(errors).length) {
      const first = Object.values(errors)[0];
      throw new Error(first || "تحقق من النموذج");
    }
    const images = media.filter((item) => item.media_type === "image");
    if (!images.some((m) => m.is_cover) && images[0]) {
      await vehicleMediaRepository.setCover(client, vehicleId, images[0].id);
    }

    await this.ensureSellerProfile(client, userId);
    const payload = formToPayload(values);
    const existing = await vehicleRepository.getById(client, vehicleId);
    if (!existing || existing.seller_id !== userId) {
      throw new Error("غير مصرح");
    }
    if (!["draft", "rejected"].includes(existing.status)) {
      throw new Error("لا يمكن إرسال هذه السيارة");
    }

    return vehicleRepository.update(client, vehicleId, {
      ...payload,
      status: "pending_review",
      rejection_reason: null,
    });
  },

  async uploadImage(
    client: AppSupabaseClient,
    userId: string,
    vehicleId: string,
    file: File,
    category: VehicleMediaCategory,
  ) {
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type as (typeof ACCEPTED_IMAGE_TYPES)[number])) {
      throw new Error("صيغة الصورة غير مدعومة (JPEG/PNG/WebP)");
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      throw new Error("حجم الصورة أكبر من 5 ميجابايت");
    }
    const existing = await vehicleMediaRepository.listByVehicle(
      client,
      vehicleId,
    );
    const images = existing.filter((item) => item.media_type === "image");
    if (images.length >= MAX_VEHICLE_IMAGES) {
      throw new Error(`الحد الأقصى ${MAX_VEHICLE_IMAGES} صورة`);
    }
    const { publicUrl } = await storageService.uploadVehicleImage(
      client,
      userId,
      vehicleId,
      file,
    );
    const isCover = images.length === 0;
    return vehicleMediaRepository.insert(client, {
      vehicle_id: vehicleId,
      url: publicUrl,
      sort_order: images.length,
      is_cover: isCover,
      media_type: "image",
      media_category: category,
    });
  },

  async uploadVideo(
    client: AppSupabaseClient,
    userId: string,
    vehicleId: string,
    file: File,
  ) {
    const extension = file.name.split(".").pop()?.toLowerCase();
    const normalizedType =
      file.type === "video/webm" || extension === "webm"
        ? "video/webm"
        : file.type === "video/mp4" ||
            file.type === "video/x-m4v" ||
            file.type === "application/octet-stream" ||
            extension === "mp4" ||
            extension === "m4v"
          ? "video/mp4"
          : null;
    if (!normalizedType || !ACCEPTED_VIDEO_TYPES.includes(normalizedType)) {
      throw new Error("صيغة الفيديو غير مدعومة (MP4/WebM)");
    }
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      throw new Error("حجم الفيديو أكبر من 50 ميجابايت");
    }
    const existing = await vehicleMediaRepository.listByVehicle(client, vehicleId);
    if (existing.some((item) => item.media_type === "video")) {
      throw new Error("يمكن إضافة فيديو واحد فقط للسيارة");
    }
    const { publicUrl } = await storageService.uploadVehicleVideo(
      client,
      userId,
      vehicleId,
      file,
      normalizedType,
    );
    return vehicleMediaRepository.insert(client, {
      vehicle_id: vehicleId,
      url: publicUrl,
      sort_order: existing.length,
      is_cover: false,
      media_type: "video",
      media_category: "other",
    });
  },

  async uploadDocument(
    client: AppSupabaseClient,
    userId: string,
    vehicleId: string,
    file: File,
    docType: DocType,
  ) {
    if (
      !ACCEPTED_DOC_TYPES.includes(
        file.type as (typeof ACCEPTED_DOC_TYPES)[number],
      )
    ) {
      throw new Error("صيغة المستند غير مدعومة (PDF/JPEG/PNG)");
    }
    if (file.size > MAX_DOC_SIZE_BYTES) {
      throw new Error("حجم المستند أكبر من 10 ميجابايت");
    }
    const { path } = await storageService.uploadVehicleDocument(
      client,
      userId,
      vehicleId,
      file,
    );
    // Store storage path; private bucket — signed URL generated when viewing
    return vehicleDocumentRepository.insert(client, {
      vehicle_id: vehicleId,
      uploaded_by: userId,
      doc_type: docType,
      url: path,
      file_name: file.name,
    });
  },

  async getDocumentSignedUrl(
    client: AppSupabaseClient,
    path: string,
  ): Promise<string> {
    const { data, error } = await client.storage
      .from("vehicle-documents")
      .createSignedUrl(path, 60 * 10);
    if (error) throw new Error(userFacingError(error, "تعذر فتح المستند الآن. حاول مرة ثانية."));
    return data.signedUrl;
  },

  async adminListPending(client: AppSupabaseClient) {
    return vehicleRepository.listPendingReview(client);
  },

  async adminReview(
    client: AppSupabaseClient,
    vehicleId: string,
    action: "approve" | "reject",
    note = "",
  ): Promise<VehicleRow> {
    const { data, error } = await client.rpc("admin_review_vehicle", {
      p_vehicle_id: vehicleId,
      p_action: action,
      p_note: note,
    });
    if (error) {
      if (error.message.includes("reject_reason")) {
        throw new Error("سبب الرفض مطلوب");
      }
      if (error.message.includes("forbidden")) {
        throw new Error("غير مصرح — للمشرفين فقط");
      }
      if (error.message.includes("not_pending")) {
        throw new Error("السيارة ليست قيد المراجعة");
      }
      throw new Error(userFacingError(error, "تعذر تسجيل قرار المراجعة الآن. حاول مرة ثانية."));
    }
    return data as VehicleRow;
  },
};
