import type {
  Vehicle,
  VehicleStatus,
  InsertTables,
  UpdateTables,
} from "@/types/database";
import type { AppSupabaseClient } from "@/lib/supabase/types";

export type VehicleRow = Vehicle & {
  trim?: string;
  color?: string;
  vin?: string;
  plate_number?: string | null;
  transmission?: string;
  fuel_type?: string;
  engine?: string;
  drive_type?: string;
  description_ar?: string;
  description_en?: string;
  rejection_reason?: string | null;
  auction_count?: number;
  reauction_eligible?: boolean;
  free_reauction_count?: number;
  free_reauctions_used?: number;
  unsold_reason?: string | null;
};

export const vehicleRepository = {
  async getById(
    client: AppSupabaseClient,
    id: string,
  ): Promise<VehicleRow | null> {
    const { data, error } = await client
      .from("vehicles")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data as VehicleRow | null;
  },

  async listBySeller(
    client: AppSupabaseClient,
    sellerId: string,
    status?: VehicleStatus,
  ): Promise<VehicleRow[]> {
    let q = client
      .from("vehicles")
      .select("*")
      .eq("seller_id", sellerId)
      .order("updated_at", { ascending: false });
    if (status) q = q.eq("status", status);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []) as VehicleRow[];
  },

  async countBySellerStatus(
    client: AppSupabaseClient,
    sellerId: string,
  ): Promise<Record<string, number>> {
    const { data, error } = await client
      .from("vehicles")
      .select("status")
      .eq("seller_id", sellerId);
    if (error) throw error;
    const counts: Record<string, number> = {
      all: 0,
      draft: 0,
      pending_review: 0,
      approved: 0,
      rejected: 0,
    };
    for (const row of (data ?? []) as Array<{ status: string }>) {
      counts.all += 1;
      if (row.status in counts) counts[row.status] += 1;
    }
    return counts;
  },

  async listPendingReview(client: AppSupabaseClient): Promise<VehicleRow[]> {
    const { data, error } = await client
      .from("vehicles")
      .select("*")
      .eq("status", "pending_review")
      .order("updated_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as VehicleRow[];
  },

  async create(
    client: AppSupabaseClient,
    row: InsertTables<"vehicles"> & Record<string, unknown>,
  ): Promise<VehicleRow> {
    const { data, error } = await client
      .from("vehicles")
      .insert(row)
      .select("*")
      .single();
    if (error) throw error;
    return data as VehicleRow;
  },

  async update(
    client: AppSupabaseClient,
    id: string,
    patch: UpdateTables<"vehicles"> & Record<string, unknown>,
  ): Promise<VehicleRow> {
    const { data, error } = await client
      .from("vehicles")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return data as VehicleRow;
  },

  async listPublic(client: AppSupabaseClient, limit = 24): Promise<VehicleRow[]> {
    const { data, error } = await client
      .from("vehicles")
      .select("*")
      .in("status", ["approved", "ready_for_auction", "in_auction", "sold"])
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as VehicleRow[];
  },
};
