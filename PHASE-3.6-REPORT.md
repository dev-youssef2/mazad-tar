# Phase 3.6 — Settlement Hardening Report

## Critical issues → resolution

| # | Critical issue | Resolution |
|---|----------------|------------|
| 1 | Deposit stuck on completion | `wallet_capture` on `admin_mark_vehicle_delivered` |
| 2 | Illegal payment order | Strict status + prior payment checks in RPC |
| 3 | Admin price unguarded / mid-payment break | Price only from `waiting_admin_price_approval`; reject cancels pending payments |
| 4 | Winner not validated | `close_auction_to_seller_approval` reads max bid from `bids` + requires reserved participation |
| 5 | Payments before admin price | Seller accept → `waiting_admin_price_approval`; payments created only on admin approve |
| 6 | Dual release paths | Dropped `release_auction_participation`; only `wallet_release` via refund complete |
| 7 | No settlement audit | Append-only `settlement_events` |
| 8 | Bids without deposit | RLS insert requires reserved participation |
| 9 | Non-idempotent money RPCs | `rpc_idempotency` + keys on all critical RPCs |
| 10 | Dual SOT vehicle/session | Session = deal; vehicle inventory synced |

Also: refund partial unique index; fee write in DB transaction; forfeit path; RBAC capabilities; tightened session/bid RLS; transition rules table.

## Migrations
- `20260725400000_phase36_settlement_hardening.sql`
- `20260725400001_phase36_rpcs.sql`
- `20260725400002_phase36_rls.sql`
- `20260725400003_phase36_drop_legacy_rpc_signatures.sql`

## Services updated
- `auction-lifecycle-service` (close without manual winner)
- `seller-decision-service`
- `payment-workflow-service` (+ forfeit, strict errors)
- `refund-service` (idempotent keys)
- `participation-service` (no release)
- `admin-settlement-service` (approvePrice order)
- `fee-service` (DB is authority on settle)
- `reauction-service`
- New: `domain/state-machine.ts`, `lib/idempotency.ts`, `settlement-event-repository`

## Not done (by design)
Live bidding · payment gateway · notifications · new UI pages

## Apply
Run migrations 0000→0003 in order on Supabase, then grant capabilities to ops users if not full `is_admin`.
