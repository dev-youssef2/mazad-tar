/** Platform setting keys (values in platform_settings table). */

export const SETTING_KEYS = {
  DEFAULT_DEPOSIT_SAR: "default_deposit_sar",
  INITIAL_PAYMENT_PERCENT: "initial_payment_percent",
  PAYMENT_DEADLINE_HOURS_INITIAL: "payment_deadline_hours_initial",
  PAYMENT_DEADLINE_HOURS_REMAINING: "payment_deadline_hours_remaining",
  DEFAULT_FREE_REAUCTION_COUNT: "default_free_reauction_count",
  STORAGE_DAILY_RATE_SAR: "storage_daily_rate_sar",
  AUCTION_EXTENSION_WINDOW_SECONDS: "auction_extension_window_seconds",
  AUCTION_EXTENSION_SECONDS: "auction_extension_seconds",
  AUCTION_MAX_EXTENSIONS: "auction_max_extensions",
  SELLER_DECISION_TIMEOUT_HOURS: "seller_decision_timeout_hours",
  SELLER_TIMEOUT_AUTO_REJECT: "seller_timeout_auto_reject",
} as const;

/** Fallback only when DB unreachable — prefer platform_settings. */
export const SETTINGS_FALLBACKS = {
  default_deposit_sar: 2500,
  initial_payment_percent: 30,
  payment_deadline_hours_initial: 48,
  payment_deadline_hours_remaining: 168,
  default_free_reauction_count: 1,
  storage_daily_rate_sar: 0,
  auction_extension_window_seconds: 180,
  auction_extension_seconds: 180,
  auction_max_extensions: 10,
  seller_decision_timeout_hours: 24,
  seller_timeout_auto_reject: 1,
} as const;
