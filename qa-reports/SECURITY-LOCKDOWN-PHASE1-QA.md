# SECURITY LOCKDOWN — PHASE 1 — QA report

Date: 2026-08-08  
QA project: `vgqjjcqxjbusiwpwtazs`  
Production touched: **NO**  
Phase 2 started: **NO**

## A. Migration applied

**YES.** `supabase/migrations/20260808120000_security_lockdown_phase1.sql` is active on QA. Direct probes confirmed the new function/table grants, restricted auction columns, RLS on `auction_transition_rules`, and the Realtime publication projection.

## B. RPC security

**PASS.** Anonymous, User A, User B, database admin, and service-role REST clients were all denied direct execution of internal RPCs. Legitimate public RPC chains continued to execute their internal helpers through the function owner.

## C. RLS

**PASS.** User A could not read User B's profile, wallet, draft vehicle, media, or documents. Owners retained permitted profile/draft-vehicle/media operations. Self-promotion and self-reactivation were denied. A real active admin retained cross-user read/update access.

## D. Storage

**PASS.** Owner upload/read succeeded under `{auth.uid()}/{vehicle_id}/file`. Cross-user upload, private-document read, and media deletion were denied. Disposable objects were removed.

## E. Admin authorization

**PASS.** Production-mode browser checks showed:

- Anonymous `/admin` → `/login?next=/admin`.
- Forged Presentation cookie → `/login`.
- Normal authenticated user → `/`.
- Active `profiles.is_admin = true` user → `/admin`.

## F. Realtime and auction data exposure

**PASS.** A focused live bid delivered an `auction_sessions` update. Its payload contained the safe projection only and excluded `highest_bidder_id`, `winner_user_id`, `bidder_id`, and settlement notes. Direct reads of sensitive columns were denied. `get_auction_room` returned a masked bidder label and no bidder UUID.

## G. Demo fallback

**PASS.** A production build was created with `NEXT_PUBLIC_SHOWCASE_DATA=true` deliberately. Production still rendered no Demo marketplace links, and a Demo vehicle API request failed closed with HTTP 503 instead of returning mock inventory.

## H. Trust signals

**PASS after Phase 1 fixes.** Public vehicle, live-auction, brand, city, and per-city counters are now derived from the returned marketplace data. Hard-coded `6840` users, the minimum of 18 cities, and fixed city inventory counts were removed from `src/components/home/marketplace-discovery.tsx`.

A manual administrator review subsequently found additional Presentation-only records in the Admin overview, auctions, users, wallets, and settings pages, plus unconditional Demo account data in profile, wallet, bids, and notifications. These were removed from QA/Production behavior:

- Admin modules that are not connected to real repositories now show an explicit unavailable state with no sample totals, names, auctions, or transactions.
- The real Supabase-backed vehicle review module remains enabled.
- Account Demo components are reachable only through the explicit development Showcase gate; QA/Production fail closed.
- Profile, wallet, bids, and notifications routes now require authentication.
- Browser verification confirmed that the affected pages contain none of the known Presentation records or balances.

## I. Auction security regression

Phase 5 developer regression: **31 PASS / 2 FAIL / 1 SKIP**.

- Atomic bidding, authorization, direct-insert denial, idempotency, anti-sniping, concurrency, settlement E2E, and cleanup passed.
- The reported Realtime `wait_timeout` is **LOW** test reliability, not a reproduced product/security failure. The focused Phase 1 Realtime test passed twice and proved that bidder UUIDs are not published.
- Seller-timeout scheduling remains an open **MEDIUM** Phase 5 defect: `run_auction_scheduler` calls `seller_decide_auction` without an authenticated user, while that function raises `not_authenticated`. Exact locations: `supabase/migrations/20260802120000_phase5_auction_core.sql:447` and `supabase/migrations/20260725400001_phase36_rpcs.sql:213`. This path predates Phase 1 and fails before any Phase 1 internal helper runs, so it was not changed under the Phase 1-only constraint.
- Query-plan inspection was skipped because the Developer QA project does not expose `db_plan`; performance work is outside Phase 1.

## Verification and cleanup

- `npm run test:security:phase1` → **12/12 PASS**.
- `npm run qa:security:phase1` → **18/18 PASS**.
- `npm run build` → **PASS**.
- Final QA fixture audit: **0 users, 0 vehicles, 0 auctions**.

No CRITICAL or HIGH Phase 1 security failures remain in the tested scope. The only open product defect is the unrelated MEDIUM seller-timeout scheduler path described above.
