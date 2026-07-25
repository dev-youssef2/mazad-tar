# Mazad Tar — Phase 3.5 Architecture Report  
## Business Rules & Backend Refactor

**Scope:** schema + RPC + services + repositories · **No** live bidding · payment gateway · notifications · new UI  

---

## 1. ER diagram (logical)

```mermaid
erDiagram
  profiles ||--|| wallets : has
  profiles ||--o{ vehicles : sells
  profiles ||--o{ auction_participations : joins
  profiles ||--o{ refund_requests : requests
  profiles ||--o{ settlement_payments : pays

  vehicles ||--o{ auction_sessions : "many sessions / re-auction"
  vehicles ||--o{ vehicle_media : has
  vehicles ||--o{ vehicle_documents : has
  vehicles ||--o{ storage_fee_accruals : may_accrue

  auction_sessions ||--o{ auction_participations : deposits
  auction_sessions ||--o{ bids : receives
  auction_sessions ||--o{ settlement_payments : "30% + remaining"
  auction_sessions ||--o{ fee_line_items : snapshots
  auction_sessions ||--o| auction_sessions : reauction_of

  auction_participations ||--o{ refund_requests : may_request

  fee_configs ||--o{ fee_line_items : defines
  platform_settings ||--o| platform_settings : config
  storage_fee_rules ||--o{ storage_fee_accruals : rates
```

---

## 2. Lifecycle models

### 2.1 Vehicle
```
draft → pending_review → approved | rejected
approved → scheduled → in_auction → auction_ended
  → sold | unsold → (reauction_eligible) → approved → scheduled…
  → archived
```

### 2.2 Auction session (happy path)
```
scheduled → live → highest_bid / close RPC
  → waiting_seller_approval
  → seller_accepted → waiting_initial_payment (30%)
  → waiting_remaining_payment
  → waiting_ownership_transfer
  → ready_for_delivery
  → completed
```

### 2.3 Seller reject path
```
waiting_seller_approval → seller_rejected → auction_failed
  → vehicle.unsold + reauction_eligible
  → participations → refund_available
```

### 2.4 Deposit participation
```
reserved → waiting_seller_approval (winner)
        → refund_available (losers / failed)
refund_available → refund_requested → refunded | (reject) → refund_available
winner path: waiting_payment → waiting_ownership_transfer → completed
```

---

## 3. Deposit rules

| Rule | Implementation |
|------|----------------|
| Per auction deposit | `auction_participations.reserved_amount` |
| Not hardcoded | `auction_sessions.reservation_amount` OR `platform_settings.default_deposit_sar` (fallback 2500) |
| Custom e.g. 3000 | set `reservation_amount` when scheduling |
| Concurrent auctions | sum of each session deposit (wallet available must cover next join) |
| Refund | **not automatic** — `request_refund` → admin `admin_process_refund` |

---

## 4. New / updated tables

| Table | Purpose |
|-------|---------|
| `platform_settings` | Configurable defaults (deposit, payment %, deadlines, storage rate) |
| `fee_configs` | Buyer/seller commission, transfer, inspection, VAT, storage daily |
| `fee_line_items` | Per-session fee snapshot |
| `settlement_payments` | initial_30 + remaining rows, due dates, manual paid mark |
| `refund_requests` | User-initiated refund workflow |
| `storage_fee_rules` | Daily rate + grace days |
| `storage_fee_accruals` | Accrual records (no auto job yet) |
| `auction_sessions` + cols | Settlement + seller/admin decisions + payment deadlines |
| `vehicles` + cols | auction_count, reauction_*, unsold_reason |
| `auction_participations` | Expanded deposit statuses + deposit_label |

---

## 5. Migrations

1. `20260725300000_phase35_schema.sql` — enums, tables, RLS, settings seed, fee seed  
2. `20260725300001_phase35_rpcs.sql` — all business RPCs  
3. `20260725300002_phase35_indexes.sql` — open-session uniqueness for full lifecycle  

---

## 6. RPC functions

| RPC | Actor | Effect |
|-----|-------|--------|
| `join_auction_session` | buyer | Reserve session deposit (configurable amount) |
| `close_auction_to_seller_approval` | admin | Set winner candidate; wait seller |
| `seller_decide_auction` | seller | Accept → payment schedule / Reject → failed + refunds |
| `admin_decide_price` | admin | Approve/reject price outcome |
| `admin_mark_payment_received` | admin | Mark 30% or remaining paid; advance status |
| `admin_mark_ownership_transferred` | admin | → ready_for_delivery |
| `admin_mark_vehicle_delivered` | admin | → completed + vehicle sold |
| `admin_enable_reauction` | admin | Mark vehicle eligible + approved |
| `admin_schedule_auction` | admin | Create session; bump auction_count |
| `request_refund` | user | Refund request (not auto) |
| `admin_process_refund` | admin | processing / completed / rejected |
| `get_setting_numeric` | system | Read platform settings |

---

## 7. Service layer (business rules)

| Service | Responsibility |
|---------|----------------|
| `feeService` | Fee engine from `fee_configs` |
| `auctionLifecycleService` | Schedule + close to seller approval |
| `sellerDecisionService` | Accept/reject highest bid |
| `paymentWorkflowService` | 30% / remaining / ownership / delivery |
| `refundService` | Request + admin process |
| `reauctionService` | Eligibility + enable |
| `adminSettlementService` | Admin facade for all settlement actions |
| `walletService` | Deposit eligibility (session amount, not hardcoded) |
| `participationService` | Join with configurable deposit |
| `storageFeeService` | Rate + projection only (no auto bill) |

Import barrel: `src/services/index.ts`  
Domain enums: `src/domain/status.ts`, `fees.ts`, `settings.ts`

---

## 8. Admin capabilities (service-ready)

- Approve / reject seller price (`adminSettlementService.approveSellerPrice` / `rejectSellerPrice`)  
- Mark payment received (initial_30 | remaining)  
- Mark ownership transferred  
- Mark vehicle delivered  
- Enable re-auction  
- Schedule auction with custom deposit  
- Process refunds  

**No new admin UI** in 3.5 — call services from future Phase 4 screens.

---

## 9. Fees (configurable)

| Code | Meaning | Seed |
|------|---------|------|
| `buyer_commission` | Buyer % | 2.5% |
| `seller_commission` | Seller % | 2.5% |
| `transfer_fee` | Transfer | 0 fixed |
| `inspection_fee` | Inspection | 0 fixed |
| `vat` | VAT on applicable fees | 15% |
| `storage_fee_daily` | Daily storage | 0 |

---

## 10. Explicit non-goals (this phase)

- Live auction engine / realtime bids  
- Payment gateway  
- Automatic refunds  
- Automatic storage billing  
- Notifications  
- New customer/admin pages  

---

## 11. Apply order

```text
supabase db push
# or run 20260725300000 → 000001 → 000002 in SQL editor
```

---

## 12. Recommendations before Phase 4

1. Apply migrations on staging; seed admin profile.  
2. Admin UI for settlement queue + schedule auction form.  
3. Seller UI: accept/reject highest bid.  
4. Buyer UI: join (deposit) + refund request.  
5. Live bid engine writes only into `bids` then calls `close_auction_to_seller_approval`.  
6. Payment gateway marks `settlement_payments` via webhook → same admin mark RPC or service.  
7. Cron later: overdue payments, storage accrual inserts.  
8. Regenerate Supabase types after migrate.
