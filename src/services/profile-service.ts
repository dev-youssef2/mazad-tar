import { profileRepository } from "@/repositories/profile-repository";
import type { Profile, SellerType } from "@/types/database";
import type { AppSupabaseClient } from "@/lib/supabase/types";

export const profileService = {
  async getProfile(
    client: AppSupabaseClient,
    userId: string,
  ): Promise<Profile | null> {
    return profileRepository.getById(client, userId);
  },

  async updateProfile(
    client: AppSupabaseClient,
    userId: string,
    input: {
      fullName?: string;
      phone?: string | null;
      city?: string | null;
      isSeller?: boolean;
      sellerType?: SellerType | null;
      businessName?: string | null;
      commercialRegister?: string | null;
    },
  ): Promise<Profile> {
    const patch: Parameters<typeof profileRepository.update>[2] = {};
    if (input.fullName !== undefined) patch.full_name = input.fullName;
    if (input.phone !== undefined) patch.phone = input.phone;
    if (input.city !== undefined) patch.city = input.city;
    if (input.businessName !== undefined) {
      patch.business_name = input.businessName;
    }
    if (input.commercialRegister !== undefined) {
      patch.commercial_register = input.commercialRegister;
    }
    if (input.isSeller !== undefined) {
      patch.is_seller = input.isSeller;
      if (!input.isSeller) {
        patch.seller_type = null;
      }
    }
    if (input.sellerType !== undefined && input.isSeller !== false) {
      patch.seller_type = input.sellerType;
      if (input.sellerType) patch.is_seller = true;
    }

    return profileRepository.update(client, userId, patch);
  },
};
