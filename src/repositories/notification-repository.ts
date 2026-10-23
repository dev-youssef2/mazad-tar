import type { Notification } from "@/types/database";
import type { AppSupabaseClient } from "@/lib/supabase/types";

export const notificationRepository = {
  async listForUser(
    client: AppSupabaseClient,
    userId: string,
    limit = 40,
  ): Promise<Notification[]> {
    const { data, error } = await client
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as Notification[];
  },

  async markRead(client: AppSupabaseClient, userId: string, id: string) {
    const { error } = await client
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", userId);
    if (error) throw error;
  },

  async markAllRead(client: AppSupabaseClient, userId: string) {
    const { error } = await client
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", userId)
      .is("read_at", null);
    if (error) throw error;
  },
};
