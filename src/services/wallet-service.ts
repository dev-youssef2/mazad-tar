import { DEFAULT_DEPOSIT_SAR_FALLBACK, sumDepositAmounts } from "@/lib/constants";
import { participationRepository } from "@/repositories/participation-repository";
import { walletRepository } from "@/repositories/wallet-repository";
import { settingsRepository } from "@/repositories/settings-repository";
import type { Wallet } from "@/types/database";
import type { AppSupabaseClient } from "@/lib/supabase/types";

/**
 * Wallet + deposit eligibility.
 * Deposit amounts are NOT hardcoded — use session.reservation_amount
 * or platform_settings.default_deposit_sar.
 */
export const walletService = {
  async getWallet(
    client: AppSupabaseClient,
    userId: string,
  ): Promise<Wallet | null> {
    return walletRepository.getByUserId(client, userId);
  },

  async getDefaultDeposit(client: AppSupabaseClient): Promise<number> {
    return settingsRepository.getDefaultDeposit(client);
  },

  async getActiveParticipationCount(
    client: AppSupabaseClient,
    userId: string,
  ): Promise<number> {
    return participationRepository.countActiveByUser(client, userId);
  },

  async getReservedTotal(
    client: AppSupabaseClient,
    userId: string,
  ): Promise<number> {
    return participationRepository.sumReservedByUser(client, userId);
  },

  /**
   * Can join another auction requiring `depositAmount` (from session).
   * Example: 2500 + 3000 concurrent ⇒ need 5500 available over time as reserved.
   */
  async canJoinWithDeposit(
    client: AppSupabaseClient,
    userId: string,
    depositAmount: number,
  ): Promise<{
    ok: boolean;
    available: number;
    reserved: number;
    activeCount: number;
    requiredForNext: number;
    reason?: string;
  }> {
    const wallet = await walletRepository.getByUserId(client, userId);
    const activeCount = await participationRepository.countActiveByUser(
      client,
      userId,
    );
    const available = Number(wallet?.available_balance ?? 0);
    const reserved = Number(wallet?.reserved_balance ?? 0);
    const requiredForNext = Number(depositAmount) || 0;

    if (!wallet) {
      return {
        ok: false,
        available: 0,
        reserved: 0,
        activeCount,
        requiredForNext,
        reason: "no_wallet",
      };
    }

    if (requiredForNext <= 0) {
      return {
        ok: false,
        available,
        reserved,
        activeCount,
        requiredForNext,
        reason: "invalid_deposit",
      };
    }

    if (available < requiredForNext) {
      return {
        ok: false,
        available,
        reserved,
        activeCount,
        requiredForNext,
        reason: "insufficient_available",
      };
    }

    return {
      ok: true,
      available,
      reserved,
      activeCount,
      requiredForNext,
    };
  },

  /** @deprecated Prefer canJoinWithDeposit(session.reservation_amount) */
  async canJoinAnotherAuction(
    client: AppSupabaseClient,
    userId: string,
    reservationAmount?: number,
  ) {
    const amount =
      reservationAmount ??
      (await this.getDefaultDeposit(client).catch(
        () => DEFAULT_DEPOSIT_SAR_FALLBACK,
      ));
    return this.canJoinWithDeposit(client, userId, amount);
  },

  expectedReservedFromAmounts(amounts: number[]): number {
    return sumDepositAmounts(amounts);
  },
};
