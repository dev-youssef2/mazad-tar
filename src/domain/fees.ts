/** Fee engine codes — amounts live in DB fee_configs, not in pages. */

export const FEE_CODES = {
  BUYER_COMMISSION: "buyer_commission",
  SELLER_COMMISSION: "seller_commission",
  TRANSFER: "transfer_fee",
  INSPECTION: "inspection_fee",
  VAT: "vat",
  STORAGE_DAILY: "storage_fee_daily",
} as const;

export type FeeCode = (typeof FEE_CODES)[keyof typeof FEE_CODES];

export type FeeRateType = "percent" | "fixed";
export type FeeAppliesTo = "buyer" | "seller" | "both" | "platform";

export type FeeConfig = {
  id: string;
  code: string;
  name_ar: string;
  name_en: string;
  rate_type: FeeRateType;
  amount: number;
  applies_to: FeeAppliesTo;
  is_active: boolean;
  vat_applicable: boolean;
  sort_order: number;
};

export type CalculatedFeeLine = {
  fee_code: string;
  applies_to: FeeAppliesTo;
  base_amount: number;
  calculated_amount: number;
  rate_type: FeeRateType;
  rate_value: number;
};
