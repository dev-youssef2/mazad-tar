# Settlement Workflow Verification Report

**Date:** 2026-07-25  
**Project:** `https://iykeevbqoaomwfjvvmlw.supabase.co`  
**Runner:** `node scripts/verify-settlement.mjs`  
**Scope:** Phase 3.6 settlement only — no new features  

## Summary

| Result | Count |
|--------|------:|
| **PASS** | **101** |
| **FAIL** | **1** (intermittent Auth Admin JWT with `sb_secret_` key — recovered via retry; C2 passed) |
| **SKIP** | 0 |
| Hard settlement failures | **0** |

**Verdict:** Settlement happy path, illegal guards, wallet ops, idempotency, RLS bid gate, fees, refund release, and forfeit **all passed live** against the deployed schema.

---

## A) Legal / illegal state transitions (static + DB rules)

| Test | Result |
|------|--------|
| Happy path A1–A8 (8 legal edges) | **PASS** |
| Illegal samples A-ill-1…8 rejected in domain matrix | **PASS** |
| DB `auction_transition_rules` = 18 rows match happy path | **PASS** |

Illegal transitions verified rejected in **live** RPCs:

| Attempt | Result | Error signal |
|---------|--------|--------------|
| Payment before seller accept / before payables | **PASS** | `payment_not_found` |
| Remaining before initial | **PASS** | `illegal_payment_step:need_waiting_remaining_payment` |
| Ownership before remaining paid | **PASS** | `remaining_not_paid` |
| Buyer calling `admin_decide_price` | **PASS** | `forbidden` |
| Seller join own auction | **PASS** | `seller_cannot_join` |
| Bid without participation (RLS) | **PASS** | RLS policy violation |

---

## B) Schema static presence (wallet / RPC / RLS)

All required symbols present in `supabase/schema.sql`:

`wallet_reserve` · `wallet_release` · `wallet_capture` · `wallet_forfeit` · `assert_session_transition` · `rpc_idempotency` · `settlement_events` · `compute_and_store_fees` · full RPC set · `has_capability` · bids participation RLS · refund open unique · no legacy `release_auction_participation`

**PASS** (25/25 checks)

---

## C) Live happy path (integration)

| Step | Result | Evidence |
|------|--------|----------|
| Schedule auction | **PASS** | session created |
| Schedule idempotent (same key) | **PASS** | same session id |
| Buyer join → reserve 2500 | **PASS** | avail 10000→7500, res 0→2500 |
| Join idempotent (no double reserve) | **PASS** | reserved stays 2500 |
| Loser join | **PASS** | |
| Close from max bid | **PASS** | winner=buyer, amount=45000 |
| Close idempotent | **PASS** | |
| Loser → `refund_available` | **PASS** | |
| Seller accept → `waiting_admin_price_approval` | **PASS** | no payments yet |
| Admin approve price | **PASS** | → `waiting_initial_payment` |
| Payments created (2) | **PASS** | initial + remaining |
| Fees written | **PASS** | 5 `fee_line_items` |
| Initial paid | **PASS** | → `waiting_remaining_payment` + remaining due_at set |
| Initial idempotent | **PASS** | |
| Remaining paid | **PASS** | → `waiting_ownership_transfer` |
| Ownership | **PASS** | → `ready_for_delivery` |
| Deliver + capture | **PASS** | session `completed`, vehicle `sold`, wallet capture −2500 reserved & total |
| Winner participation | **PASS** | `completed` |
| Settlement events | **PASS** | 10 events including schedule, join_reserve×2, close, seller_accept, admin_approve_price, payments, ownership, deliver |

---

## D) Refund path (wallet_release)

| Step | Result |
|------|--------|
| Custom deposit 3000 join | **PASS** |
| Seller reject → `auction_failed` | **PASS** |
| Participation `refund_available` | **PASS** |
| `request_refund` | **PASS** |
| Double refund rejected | **PASS** |
| `admin_process_refund` completed | **PASS** |
| Wallet release resDrop=3000 | **PASS** |
| Participation `refunded` | **PASS** |

---

## E) Forfeit path (wallet_forfeit / capture)

| Step | Result |
|------|--------|
| Forfeit after price approved (no pay) | **PASS** → `auction_failed` |
| Reserved & total drop 2500 | **PASS** |
| Participation `forfeited` | **PASS** |

---

## Wallet ops matrix

| Op | Tested | Result |
|----|--------|--------|
| **reserve** | join 2500 / join 3000 | **PASS** |
| **release** | refund complete | **PASS** |
| **capture** | delivery complete | **PASS** |
| **forfeit** | admin_forfeit_buyer | **PASS** |

---

## Idempotency

| RPC | Result |
|-----|--------|
| `admin_schedule_auction` same key | **PASS** |
| `join_auction_session` same key | **PASS** (no double reserve) |
| `close_auction_to_seller_approval` same key | **PASS** |
| `admin_mark_payment_received` initial same key | **PASS** |

---

## RLS / capabilities

| Test | Result |
|------|--------|
| Bid without participation blocked | **PASS** |
| Non-admin cannot `admin_decide_price` | **PASS** |
| Seller cannot join own vehicle auction | **PASS** |

Note: seller was granted `is_admin=true` for settlement RPCs in the fixture (capability model works when `is_admin`).

---

## Settlement events

**PASS** — append-only log recorded for the happy path (10 events). Event types observed include:  
`schedule`, `join_reserve`, `close_for_seller`, `seller_accept`, `admin_approve_price`, `mark_initial_30`, `mark_remaining`, `mark_ownership`, `mark_delivered`.

---

## Soft / operational issues (not settlement logic failures)

| Item | Severity | Notes |
|------|----------|--------|
| Intermittent `bad_jwt` on Auth Admin with `sb_secret_*` keys | Medium | Retries succeeded; prefer classic **service_role JWT** from Dashboard → Settings → API for stable admin automation |
| No public `start_live` RPC | Medium | Test used service-role `UPDATE … status='live'` (bypasses SM). Production needs an admin RPC `start_live` that calls the transition machine |
| Live bidding not present | Expected | Bids inserted via service role for fixture only |
| Test users left in Auth | Low | Emails `verify.*@example.com` — delete in Dashboard if desired |
| Soft-close / auto overdue / payment gateway | Out of scope | Not tested |

---

## Remaining production blockers before Phase 4

1. **`start_live` (and `pause` / `resume`) RPC** — must go through `assert_session_transition`; do not rely on service-role table updates in app code.  
2. **Stabilize service role key** — use legacy JWT service_role if `sb_secret_` keeps 403 intermittent on Auth Admin.  
3. **Ops:** confirm Auth redirect URLs, email templates, and real fee rates in `fee_configs`.  
4. **Admin UX** for settlement (Phase 4) — architecture verified; product UI not in scope.  
5. **Cleanup policy** for test users / orphaned sessions after CI runs.

**No blockers found in:** legal transitions, illegal rejection, deposit math, payment ordering, fee snapshot, refund/forfeit, idempotency of critical RPCs, settlement_events, bid RLS participation gate.

---

## How to re-run

```bash
cd C:\Users\Top10\Desktop\mazad-tar
node scripts/verify-settlement.mjs
```

Requires `.env.local` with URL + publishable + secret keys, and `schema.sql` applied.

---

## Conclusion

| Area | Status |
|------|--------|
| State machine (legal/illegal) | **Verified** |
| Wallet reserve/release/capture/forfeit | **Verified live** |
| Idempotency | **Verified live** |
| RLS + capability | **Verified live** (sample) |
| Settlement events | **Verified live** |
| Production readiness of settlement core | **Ready for Phase 4 UI** after adding `start_live` RPC and stabilizing service key |

**Overall live settlement score this run: 101 PASS / 0 settlement FAIL**  
(1 intermittent Auth Admin probe fail, non-blocking)
