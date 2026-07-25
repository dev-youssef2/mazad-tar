/**
 * Phase 3.6 — canonical statuses (write-path only).
 * Session status is the single source of truth for the deal.
 * Vehicle status is inventory only.
 */

/** Inventory statuses written by settlement sync / review */
export const VEHICLE_INVENTORY_STATUSES = [
  "draft",
  "pending_review",
  "approved",
  "rejected",
  "sold",
  "unsold",
  "archived",
  "withdrawn",
] as const;
export type VehicleInventoryStatus = (typeof VEHICLE_INVENTORY_STATUSES)[number];

/** @deprecated use VEHICLE_INVENTORY_STATUSES */
export const VEHICLE_STATUSES = VEHICLE_INVENTORY_STATUSES;
export type VehicleLifecycleStatus = VehicleInventoryStatus;

/**
 * Deal lifecycle — auction_sessions.status is SOT.
 * Do not use legacy: ended, settled, highest_bid, seller_accepted, seller_rejected as write targets.
 */
export const AUCTION_SESSION_STATUSES = [
  "scheduled",
  "live",
  "paused",
  "waiting_seller_approval",
  "waiting_admin_price_approval",
  "waiting_initial_payment",
  "waiting_remaining_payment",
  "waiting_ownership_transfer",
  "ready_for_delivery",
  "completed",
  "auction_failed",
  "cancelled",
] as const;
export type AuctionLifecycleStatus = (typeof AUCTION_SESSION_STATUSES)[number];

/** Session transition events (must match auction_transition_rules) */
export const SESSION_EVENTS = [
  "start_live",
  "pause",
  "resume_live",
  "close_for_seller",
  "seller_accept",
  "seller_reject",
  "admin_approve_price",
  "admin_reject_price",
  "mark_initial_paid",
  "mark_remaining_paid",
  "mark_ownership",
  "mark_delivered",
  "forfeit_buyer",
  "cancel",
] as const;
export type SessionEvent = (typeof SESSION_EVENTS)[number];

export const SESSION_TRANSITIONS: Record<
  string,
  Partial<Record<SessionEvent, AuctionLifecycleStatus>>
> = {
  scheduled: { start_live: "live", cancel: "cancelled" },
  live: {
    pause: "paused",
    close_for_seller: "waiting_seller_approval",
    cancel: "cancelled",
  },
  paused: {
    resume_live: "live",
    close_for_seller: "waiting_seller_approval",
    cancel: "cancelled",
  },
  waiting_seller_approval: {
    seller_accept: "waiting_admin_price_approval",
    seller_reject: "auction_failed",
  },
  waiting_admin_price_approval: {
    admin_approve_price: "waiting_initial_payment",
    admin_reject_price: "auction_failed",
  },
  waiting_initial_payment: {
    mark_initial_paid: "waiting_remaining_payment",
    forfeit_buyer: "auction_failed",
  },
  waiting_remaining_payment: {
    mark_remaining_paid: "waiting_ownership_transfer",
    forfeit_buyer: "auction_failed",
  },
  waiting_ownership_transfer: {
    mark_ownership: "ready_for_delivery",
  },
  ready_for_delivery: {
    mark_delivered: "completed",
  },
};

export function assertSessionTransition(
  from: string,
  event: SessionEvent,
): AuctionLifecycleStatus {
  const to = SESSION_TRANSITIONS[from]?.[event];
  if (!to) {
    throw new Error(`illegal_transition:${from}:${event}`);
  }
  return to;
}

/** Deposit / participation (no legacy write) */
export const PARTICIPATION_STATUSES = [
  "reserved",
  "waiting_seller_approval",
  "waiting_payment",
  "waiting_ownership_transfer",
  "captured",
  "completed",
  "refund_available",
  "refund_requested",
  "refunded",
  "forfeited",
] as const;
export type ParticipationLifecycleStatus =
  (typeof PARTICIPATION_STATUSES)[number];

export const REFUND_REQUEST_STATUSES = [
  "requested",
  "processing",
  "completed",
  "rejected",
] as const;
export type RefundRequestStatus = (typeof REFUND_REQUEST_STATUSES)[number];

export const PAYMENT_KINDS = ["initial_30", "remaining"] as const;
export type PaymentKind = (typeof PAYMENT_KINDS)[number];

export const PAYMENT_RECORD_STATUSES = [
  "pending",
  "partial",
  "paid",
  "overdue",
  "cancelled",
] as const;

export const AUCTION_HAPPY_PATH: AuctionLifecycleStatus[] = [
  "scheduled",
  "live",
  "waiting_seller_approval",
  "waiting_admin_price_approval",
  "waiting_initial_payment",
  "waiting_remaining_payment",
  "waiting_ownership_transfer",
  "ready_for_delivery",
  "completed",
];

export function isOpenDealStatus(status: string): boolean {
  return (
    status === "scheduled" ||
    status === "live" ||
    status === "paused" ||
    status === "waiting_seller_approval" ||
    status === "waiting_admin_price_approval" ||
    status === "waiting_initial_payment" ||
    status === "waiting_remaining_payment" ||
    status === "waiting_ownership_transfer" ||
    status === "ready_for_delivery"
  );
}

/** @deprecated use isOpenDealStatus */
export function isOpenAuctionStatus(status: string): boolean {
  return isOpenDealStatus(status);
}

export function isDepositHoldingStatus(status: string): boolean {
  return (
    status === "reserved" ||
    status === "waiting_seller_approval" ||
    status === "waiting_payment" ||
    status === "waiting_ownership_transfer"
  );
}

export const ADMIN_CAPABILITIES = [
  "vehicle_review",
  "schedule_auction",
  "settlement",
  "finance_refund",
  "finance_mark_payment",
] as const;
export type AdminCapability = (typeof ADMIN_CAPABILITIES)[number];
