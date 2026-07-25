/** Platform setting keys (values in platform_settings table). */

export const SETTING_KEYS = {
  DEFAULT_DEPOSIT_SAR: "default_deposit_sar",
  INITIAL_PAYMENT_PERCENT: "initial_payment_percent",
  PAYMENT_DEADLINE_HOURS_INITIAL: "payment_deadline_hours_initial",
  PAYMENT_DEADLINE_HOURS_REMAINING: "payment_deadline_hours_remaining",
  DEFAULT_FREE_REAUCTION_COUNT: "default_free_reauction_count",
  STORAGE_DAILY_RATE_SAR: "storage_daily_rate_sar",
} as const;

/** Fallback only when DB unreachable — prefer platform_settings. */
export const SETTINGS_FALLBACKS = {
  default_deposit_sar: 2500,
  initial_payment_percent: 30,
  payment_deadline_hours_initial: 48,
  payment_deadline_hours_remaining: 168,
  default_free_reauction_count: 1,
  storage_daily_rate_sar: 0,
} as const;
