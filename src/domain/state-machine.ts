import {
  assertSessionTransition,
  SESSION_TRANSITIONS,
  type AuctionLifecycleStatus,
  type SessionEvent,
} from "@/domain/status";

/**
 * App-level mirror of DB auction_transition_rules.
 * RPCs enforce in Postgres; services use this for pre-validation / docs.
 */
export const sessionStateMachine = {
  transitions: SESSION_TRANSITIONS,

  can(from: string, event: SessionEvent): boolean {
    return Boolean(SESSION_TRANSITIONS[from]?.[event]);
  },

  next(from: string, event: SessionEvent): AuctionLifecycleStatus {
    return assertSessionTransition(from, event);
  },

  happyPath(): AuctionLifecycleStatus[] {
    return [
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
  },
};
