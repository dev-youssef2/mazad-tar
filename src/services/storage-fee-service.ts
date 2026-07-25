import type { AppSupabaseClient } from "@/lib/supabase/types";
import { storageFeeRepository } from "@/repositories/storage-fee-repository";
import { feeService } from "@/services/fee-service";

/**
 * Storage fee architecture only — NO automatic billing in this phase.
 * Provides rate lookup + accrual projection helpers for future jobs.
 */
export const storageFeeService = {
  async getDailyRate(client: AppSupabaseClient): Promise<{
    dailyRate: number;
    graceDays: number;
    source: "fee_config" | "storage_rule" | "none";
  }> {
    const fromFee = await feeService.getDailyStorageRate(client);
    if (fromFee > 0) {
      return { dailyRate: fromFee, graceDays: 0, source: "fee_config" };
    }
    const rule = await storageFeeRepository.getActiveRule(client);
    if (rule) {
      return {
        dailyRate: Number(rule.daily_rate_sar) || 0,
        graceDays: Number(rule.grace_days) || 0,
        source: "storage_rule",
      };
    }
    return { dailyRate: 0, graceDays: 0, source: "none" };
  },

  /** Project amount for N days (not persisted). */
  projectAmount(dailyRate: number, days: number, graceDays = 0): number {
    const billable = Math.max(0, Math.floor(days) - Math.floor(graceDays));
    return Math.round(billable * dailyRate * 100) / 100;
  },

  async listAccruals(client: AppSupabaseClient, vehicleId: string) {
    return storageFeeRepository.listAccruals(client, vehicleId);
  },
};
