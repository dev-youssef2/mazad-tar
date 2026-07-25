# Phase 3.5 — Short Report

## What changed
Business architecture refactor: auction/settlement lifecycle, configurable deposits, fee engine, refund requests, payment workflow (manual), re-auction fields, storage fee prep. No live bidding, no gateway, no new UI.

## Migrations
- `20260725300000_phase35_schema.sql`
- `20260725300001_phase35_rpcs.sql`
- `20260725300002_phase35_indexes.sql`

## Tables (new)
`platform_settings` · `fee_configs` · `fee_line_items` · `settlement_payments` · `refund_requests` · `storage_fee_rules` · `storage_fee_accruals`

## Enums / statuses
Vehicle: +scheduled, auction_ended, unsold, archived  
Auction session: full settlement chain (waiting_seller_approval → … → completed / auction_failed)  
Participation: reserved → payment/ownership → refund_* / completed / forfeited  
Refund request: requested → processing → completed | rejected  

## RPCs
join · close_to_seller_approval · seller_decide · admin_decide_price · mark_payment · mark_ownership · mark_delivered · enable_reauction · schedule_auction · request_refund · process_refund  

## Services / repos created
`feeService` · `auctionLifecycleService` · `sellerDecisionService` · `paymentWorkflowService` · `refundService` · `reauctionService` · `adminSettlementService` · `storageFeeService`  
Repos: settings, fee, refund, payment, storage-fee  
Domain: `src/domain/status.ts`, `fees.ts`, `settings.ts`  
Barrel: `src/services/index.ts`

## Technical decisions
1. Settlement states live on `auction_sessions` (not a second parallel table).  
2. Deposit amount per session, default from settings (not hardcoded 2500 in RPC).  
3. Refunds require user request + admin completion.  
4. Fee math only via `feeService` + `fee_configs`.  
5. Admin actions centralized in `adminSettlementService`.  

## Before Phase 4
Apply migrations → admin settlement UI → seller accept/reject UI → buyer refund UI → then live bids + payments.

Full detail: `PHASE-3.5-ARCHITECTURE.md`
