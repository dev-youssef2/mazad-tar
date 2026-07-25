# Phase 3.6 — Settlement Hardening Architecture

## Goal
Fix every Critical Issue from the Phase 3.5 review before Phase 4.

## Single source of truth

| Concern | Authority |
|---------|-----------|
| Deal lifecycle | `auction_sessions.status` only |
| Inventory | `vehicles.status` ∈ draft/pending_review/approved/rejected/sold/unsold/archived/withdrawn |
| Deposit holding | `auction_participations.status` + wallet reserved |
| Money movements | `wallet_*` primitives only |

Vehicle is **synced** from session outcomes (`sync_vehicle_inventory`), never used as deal SOT.

## Canonical session path

```
scheduled → live → waiting_seller_approval
  → waiting_admin_price_approval   (seller accepted; NO payables yet)
  → waiting_initial_payment        (admin approved price; fees+payments created)
  → waiting_remaining_payment
  → waiting_ownership_transfer
  → ready_for_delivery
  → completed  (+ deposit capture)
```

Failure:
```
seller_reject | admin_reject_price | forfeit_buyer → auction_failed
  → vehicle unsold + reauction_eligible
  → participations refund_available (except forfeited winner)
```

Rules enforced in `auction_transition_rules` + `assert_session_transition`.

## Deposit lifecycle

| Op | Function | Effect |
|----|----------|--------|
| reserve | `wallet_reserve` | available→reserved on join |
| release | `wallet_release` | reserved→available on refund completed only |
| capture | `wallet_capture` | reserved+total decrease on delivery complete |
| forfeit | `wallet_forfeit` | same as capture on buyer default |

Legacy `release_auction_participation` **dropped**.

## Payment order (hard)

1. Admin price must be `approved`
2. Session must be `waiting_initial_payment` for initial mark
3. Initial must be `paid` before remaining mark
4. Remaining must be `paid` before ownership
5. Ownership timestamp required before delivery
6. Delivery captures deposit

## Idempotency

- `rpc_idempotency` table
- Optional `p_idempotency_key` on all money/settlement RPCs
- Re-call returns cached result
- Already-paid / already-completed short-circuit

## Audit

Append-only `settlement_events` (no client write). Every transition logs actor, from, to, payload.

## Fees

`compute_and_store_fees` runs **inside** `admin_decide_price` approve transaction.
Payment amounts = vehicle bid + buyer fees (+ VAT on applicable fees).

## RBAC

`profile_capabilities` + `has_capability()`.
`is_admin()` still grants all.
Caps: vehicle_review, schedule_auction, settlement, finance_refund, finance_mark_payment.

## RLS highlights

- Sessions: not public `true`; open statuses + parties + admin
- Bids: insert requires `reserved` participation; select scoped
- Vehicles public: approved/sold/unsold (+ owner/admin)

## Refund races

Partial unique index on open refund requests per participation.

## Migrations

1. `20260725400000_phase36_settlement_hardening.sql`
2. `20260725400001_phase36_rpcs.sql`
3. `20260725400002_phase36_rls.sql`
4. `20260725400003_phase36_drop_legacy_rpc_signatures.sql`
