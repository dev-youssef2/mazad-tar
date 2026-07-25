import type { AppSupabaseClient } from "@/lib/supabase/types";
import {
  type CalculatedFeeLine,
  type FeeConfig,
  FEE_CODES,
} from "@/domain/fees";
import { feeRepository } from "@/repositories/fee-repository";

/**
 * Fee engine — configuration + client-side projection.
 * Authoritative settlement fee write happens in DB:
 * public.compute_and_store_fees (admin_decide_price).
 */
export const feeService = {
  codes: FEE_CODES,

  async getActiveConfigs(client: AppSupabaseClient): Promise<FeeConfig[]> {
    return feeRepository.listActive(client);
  },

  calculateLine(config: FeeConfig, baseAmount: number): CalculatedFeeLine {
    const base = Number(baseAmount) || 0;
    const rate = Number(config.amount) || 0;
    const calculated =
      config.rate_type === "percent" ? (base * rate) / 100 : rate;
    return {
      fee_code: config.code,
      applies_to: config.applies_to,
      base_amount: base,
      calculated_amount: round2(calculated),
      rate_type: config.rate_type,
      rate_value: rate,
    };
  },

  /** Preview only — production settlement uses DB function */
  async calculateSettlementFees(
    client: AppSupabaseClient,
    winningBid: number,
  ): Promise<{
    lines: CalculatedFeeLine[];
    buyerTotal: number;
    sellerTotal: number;
    vatTotal: number;
    totalDueBuyer: number;
  }> {
    const configs = await feeRepository.listActive(client);
    const lines: CalculatedFeeLine[] = [];
    let commissionBase = 0;

    for (const cfg of configs) {
      if (cfg.code === FEE_CODES.VAT) continue;
      if (cfg.code === FEE_CODES.STORAGE_DAILY) continue;
      const line = this.calculateLine(cfg, winningBid);
      lines.push(line);
      if (cfg.vat_applicable && cfg.applies_to !== "platform") {
        commissionBase += line.calculated_amount;
      }
    }

    const vatCfg = configs.find((c) => c.code === FEE_CODES.VAT);
    let vatTotal = 0;
    if (vatCfg && commissionBase > 0) {
      const vatLine = this.calculateLine(vatCfg, commissionBase);
      lines.push(vatLine);
      vatTotal = vatLine.calculated_amount;
    }

    const buyerFees = sumBy(lines, "buyer");
    const sellerTotal = sumBy(lines, "seller");

    return {
      lines,
      buyerTotal: buyerFees,
      sellerTotal,
      vatTotal,
      totalDueBuyer: round2(winningBid + buyerFees),
    };
  },

  async getDailyStorageRate(client: AppSupabaseClient): Promise<number> {
    const cfg = await feeRepository.getByCode(client, FEE_CODES.STORAGE_DAILY);
    if (cfg?.is_active) return Number(cfg.amount) || 0;
    return 0;
  },
};

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function sumBy(lines: CalculatedFeeLine[], who: "buyer" | "seller") {
  return round2(
    lines
      .filter((l) => l.applies_to === who || l.applies_to === "both")
      .reduce((s, l) => s + l.calculated_amount, 0),
  );
}
