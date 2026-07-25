import type { Profile, UpdateTables } from "@/types/database";
import type { AppSupabaseClient } from "@/lib/supabase/types";

export const profileRepository = {
  async getById(
    client: AppSupabaseClient,
    userId: string,
  ): Promise<Profile | null> {
    const { data, error } = await client
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    if (error) throw error;
    return data as Profile | null;
  },

  async update(
    client: AppSupabaseClient,
    userId: string,
    patch: UpdateTables<"profiles">,
  ): Promise<Profile> {
    const { data, error } = await client
      .from("profiles")
      .update(patch)
      .eq("id", userId)
      .select("*")
      .single();
    if (error) throw error;
    return data as Profile;
  },
};
