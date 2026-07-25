# Mazad Tar — Phase 2A  
## Business Architecture & Database Design

**Scope:** design only · no Supabase · no migrations · no auth · no backend code  
**Currency:** SAR · **Min deposit:** 2,500 SAR · **Domain:** vehicles only  

---

## 1. Business architecture

### 1.1 User roles

| Role | Who | Can do |
|------|-----|--------|
| **guest** | not signed in | browse auctions, view vehicles |
| **buyer** | individual (default after signup) | fund wallet, place deposits, bid, favorites |
| **seller_individual** | private seller | submit vehicles, track listings |
| **seller_dealer** | car showroom | same + dealer profile fields |
| **seller_company** | company fleet | same + company profile fields |
| **admin** | platform staff | approve vehicles, run auctions, wallets, disputes |

One account can be **buyer + seller** (flags on profile). Admin is exclusive.

### 1.2 Vehicle lifecycle

```
draft → pending_review → rejected
                      ↘ approved → ready_for_auction → in_auction → sold
                                                              ↘ unsold → approved (relist) or withdrawn
```

| State | Meaning |
|-------|---------|
| draft | seller editing |
| pending_review | submitted to admin |
| rejected | needs fixes / denied |
| approved | eligible to enter a session |
| ready_for_auction | assigned to a session (not started) |
| in_auction | live or upcoming in an active session |
| sold | winning bid accepted |
| withdrawn | seller/admin removed |

### 1.3 Auction session lifecycle

A **session** is one timed sale of one vehicle.

```
scheduled → live → ended → settled
                    ↘ cancelled
```

| State | Meaning |
|-------|---------|
| scheduled | start time in future; deposits allowed |
| live | accepting bids |
| ended | clock stopped; winner selected or no bids |
| settled | payment/handover closed in books |
| cancelled | admin/seller cancel; deposits released |

**Rules (business):** one active session per vehicle at a time · bid floor = current bid + min increment · deposit required before first bid.

### 1.4 Deposit system (min SAR 2,500)

- Before bidding on a session, buyer must hold a **deposit reservation** ≥ max(2,500, session.deposit_required).
- On bid: deposit stays **reserved** for that session (not double-spent on other sessions if policy = one active deposit per session).
- On lose / cancel: reservation **released** → available balance.
- On win: reservation may **convert** to part of payment or stay held until settlement.
- Platform default **minimum deposit amount = 2,500 SAR** (session can require higher).

### 1.5 Wallet architecture

Per user one wallet (SAR):

| Bucket | Meaning |
|--------|---------|
| **available** | free to deposit/bid/withdraw (withdraw later) |
| **reserved** | locked for active auction deposits |
| **blocked** | frozen by admin / dispute |

Ledger-first: every money change is a **wallet transaction** row; balances are derived or updated transactionally.

### 1.6 Bid architecture

- Bids only in `live` sessions.
- Each bid: amount, bidder, timestamp, optional “outbid” chain.
- Highest valid bid at end wins.
- Soft-close (optional later): extend end if bid in last N seconds — **not required Phase 2B**.

### 1.7 Notifications

Event-driven messages (in-app first; SMS/email later):

Examples: vehicle approved/rejected · auction starting · outbid · won · deposit released · admin message.

### 1.8 Favorites

User bookmarks vehicle or session for quick return. No money impact.

### 1.9 Vehicle media

Photos (ordered), optional cover flag. Video URL later (nullable field or media type).

### 1.10 Documents

Seller/admin files: ownership proof, inspection report, ID (metadata only; storage path later). Visibility: admin + owner.

### 1.11 Workflows (short)

**Seller:** register → submit vehicle + media + docs → wait review → approved → assigned to session → monitor → sold/unsold.

**Buyer:** register → top-up wallet → open session → reserve deposit (≥ 2,500) → bid → win/lose → settle if win.

**Admin:** review vehicles → set deposit/start/end → go live / cancel → resolve disputes → adjust wallet blocks → settle winners.

---

## 2. Database architecture (simple)

Naming: `snake_case` tables. IDs: UUID. Money: integer **halalas** (SAR × 100) or decimal(12,2) — pick one in implementation; design uses **amount_sar** as number conceptually.

### 2.1 `users`

| | |
|--|--|
| **Purpose** | Account identity and role flags |
| **Why** | One person, many actions (buy/sell) |
| **PK** | `id` |
| **FK** | — |
| **Main columns** | `id`, `phone`, `email` (nullable), `full_name`, `is_buyer`, `is_seller`, `seller_type` (individual\|dealer\|company\|null), `is_admin`, `status` (active\|suspended), `created_at`, `updated_at` |

### 2.2 `seller_profiles`

| | |
|--|--|
| **Purpose** | Extra seller data (dealer name, CR, city) |
| **Why** | Keeps `users` thin |
| **PK** | `user_id` |
| **FK** | `user_id` → `users.id` |
| **Main columns** | `user_id`, `display_name`, `city`, `commercial_register` (nullable), `notes` |

### 2.3 `wallets`

| | |
|--|--|
| **Purpose** | Current SAR balances per user |
| **Why** | Fast read of available/reserved/blocked |
| **PK** | `user_id` |
| **FK** | `user_id` → `users.id` |
| **Main columns** | `user_id`, `available_sar`, `reserved_sar`, `blocked_sar`, `updated_at` |

### 2.4 `wallet_transactions`

| | |
|--|--|
| **Purpose** | Immutable money movement log |
| **Why** | Audit, support, rebuild balances |
| **PK** | `id` |
| **FK** | `user_id` → `users.id`; optional `reference_id` (session/deposit/bid) as UUID + `reference_type` text |
| **Main columns** | `id`, `user_id`, `type` (topup\|reserve\|release\|capture\|refund\|admin_adjust\|block\|unblock), `amount_sar`, `balance_after_available`, `balance_after_reserved`, `note`, `created_at` |

### 2.5 `vehicles`

| | |
|--|--|
| **Purpose** | Car listing core data |
| **Why** | Domain center (no plates) |
| **PK** | `id` |
| **FK** | `seller_id` → `users.id` |
| **Main columns** | `id`, `seller_id`, `title`, `make`, `model`, `year`, `mileage_km`, `city`, `condition`, `description`, `status`, `created_at`, `updated_at` |

### 2.6 `vehicle_media`

| | |
|--|--|
| **Purpose** | Photos (and later video) for a vehicle |
| **Why** | Multiple files per car, ordered |
| **PK** | `id` |
| **FK** | `vehicle_id` → `vehicles.id` |
| **Main columns** | `id`, `vehicle_id`, `url`, `sort_order`, `is_cover`, `media_type` (image\|video), `created_at` |

### 2.7 `vehicle_documents`

| | |
|--|--|
| **Purpose** | Proof / inspection files metadata |
| **Why** | Admin review without stuffing vehicles |
| **PK** | `id` |
| **FK** | `vehicle_id` → `vehicles.id`; `uploaded_by` → `users.id` |
| **Main columns** | `id`, `vehicle_id`, `uploaded_by`, `doc_type` (ownership\|inspection\|other), `url`, `file_name`, `created_at` |

### 2.8 `auction_sessions`

| | |
|--|--|
| **Purpose** | One timed auction for one vehicle |
| **Why** | Separates car data from sale event |
| **PK** | `id` |
| **FK** | `vehicle_id` → `vehicles.id` |
| **Main columns** | `id`, `vehicle_id`, `status`, `starts_at`, `ends_at`, `starting_bid_sar`, `current_bid_sar`, `min_increment_sar`, `deposit_required_sar` (≥ 2500), `winner_user_id` (nullable → users), `bid_count`, `created_at`, `updated_at` |

### 2.9 `deposits`

| | |
|--|--|
| **Purpose** | Reservation of wallet funds for a session |
| **Why** | Clear link bid eligibility ↔ money hold |
| **PK** | `id` |
| **FK** | `user_id` → `users.id`; `session_id` → `auction_sessions.id` |
| **Main columns** | `id`, `user_id`, `session_id`, `amount_sar`, `status` (held\|released\|captured\|forfeited), `created_at`, `released_at` |

**Rule:** unique active `held` deposit per (user_id, session_id).

### 2.10 `bids`

| | |
|--|--|
| **Purpose** | Each bid attempt/result |
| **Why** | History, winner determination |
| **PK** | `id` |
| **FK** | `session_id` → `auction_sessions.id`; `bidder_id` → `users.id` |
| **Main columns** | `id`, `session_id`, `bidder_id`, `amount_sar`, `created_at`, `is_winning` (bool, maintained) |

### 2.11 `favorites`

| | |
|--|--|
| **Purpose** | User saved vehicles |
| **Why** | Simple product feature |
| **PK** | `user_id` + `vehicle_id` (composite) |
| **FK** | both → users / vehicles |
| **Main columns** | `user_id`, `vehicle_id`, `created_at` |

### 2.12 `notifications`

| | |
|--|--|
| **Purpose** | In-app notification inbox |
| **Why** | Decouple messaging from auctions |
| **PK** | `id` |
| **FK** | `user_id` → `users.id` |
| **Main columns** | `id`, `user_id`, `type`, `title`, `body`, `link_path` (nullable), `read_at` (nullable), `created_at` |

### 2.13 `admin_review_logs` (optional but useful)

| | |
|--|--|
| **Purpose** | Vehicle approve/reject history |
| **Why** | Support + accountability without complex audit system |
| **PK** | `id` |
| **FK** | `vehicle_id` → vehicles; `admin_id` → users |
| **Main columns** | `id`, `vehicle_id`, `admin_id`, `action` (approve\|reject\|request_changes), `note`, `created_at` |

**Table count: 13** (12 core + 1 review log). No plates, no chat, no multi-currency.

---

## 3. Relationships (summary)

```
users 1──1 wallets
users 1──* wallet_transactions
users 1──1 seller_profiles (if seller)
users 1──* vehicles (as seller)
users 1──* bids
users 1──* deposits
users 1──* favorites
users 1──* notifications

vehicles 1──* vehicle_media
vehicles 1──* vehicle_documents
vehicles 1──* auction_sessions
vehicles *──* users (favorites)

auction_sessions 1──* bids
auction_sessions 1──* deposits
auction_sessions *──1 vehicles
auction_sessions *──0..1 users (winner)
```

**Money path:** top-up → `wallet_transactions` + `wallets.available` → open `deposits` (held) moves available→reserved → bid rows → end: release or capture via transactions.

**Sale path:** vehicle approved → `auction_sessions` scheduled → live → bids → ended + winner → settled.

---

## 4. Recommendations before implementation (Phase 2B+)

1. **Lock money units** (halalas integer vs decimal) before any wallet code.  
2. **Min deposit 2,500** as platform constant; session may set higher only.  
3. **Idempotent** top-up/webhook keys when payments arrive later.  
4. **One held deposit per user per session**; define multi-session bidding policy early.  
5. **No realtime** until bid volume needs it; polling is fine at start.  
6. **Storage:** Supabase Storage paths only in `url` columns later — not now.  
7. **RLS design** after schema: seller owns vehicles; bidder sees own bids; admin all.  
8. **Do not** add plates, chat, multi-auction cart, or complex escrow until core path works.  
9. **Seed** statuses as enums/check constraints in migration phase.  
10. **Implement order:** users/wallets → vehicles/media → sessions → deposits → bids → notifications.

---

## 5. Out of scope (this phase)

Supabase project · SQL · migrations · auth UI · APIs · Flutter · payment gateway.
