# Mazad Tar — Phase 2B Report  
## Production Backend Foundation

**Scope:** Supabase schema + auth email + app layer foundation  
**Not included:** payments, SMS, live bidding, admin dashboard, analytics  

---

## Architecture applied (before code)

| Topic | Decision |
|-------|----------|
| Deposit | **Wallet reservation only** — no `deposits` table |
| Min join | **SAR 2,500** per active auction (`N × 2500` reserved) |
| Participation | `auction_participations` links user ↔ session + reserved amount |
| Wallet | `total_balance`, `available_balance`, `reserved_balance` (sum constraint) |
| Auction status | `scheduled` → `live` → **`paused`** → `ended` → `settled` / `cancelled` |
| Vehicle ↔ session | **1 vehicle : many sessions** (history + reschedule); unique open session partial index |
| Profile | **Single `profiles` table** + `seller_type` (individual/dealer/company) |

---

## Tables created

1. `profiles`  
2. `wallets`  
3. `wallet_transactions`  
4. `vehicles`  
5. `vehicle_media`  
6. `vehicle_documents`  
7. `auction_sessions`  
8. `auction_participations`  
9. `bids`  
10. `favorites`  
11. `notifications`  
12. `admin_review_logs`  

View: `platform_constants`  
RPCs: `join_auction_session`, `release_auction_participation`  
Trigger: `handle_new_user` → profile + empty wallet  

---

## Migrations created

| File | Purpose |
|------|---------|
| `supabase/migrations/20260725100000_init_schema.sql` | Schema, enums, trigger |
| `supabase/migrations/20260725100001_rls_foundation.sql` | RLS policies |
| `supabase/migrations/20260725100002_storage_and_realtime.sql` | Buckets + realtime publication |
| `supabase/migrations/20260725100003_wallet_reserve_rpc.sql` | Join/release reservation RPCs |

---

## Authentication completed

| Flow | Route / mechanism |
|------|-------------------|
| Sign up | `/register` + `auth.signUp` (email) |
| Login | `/login` + `signInWithPassword` |
| Logout | Header button + `signOut` |
| Password reset | `/reset-password` email link → `/update-password` |
| OAuth callback | `/auth/callback` (code exchange) |
| Session refresh | `src/middleware.ts` via `@supabase/ssr` |

Arabic-first copy in `auth.*` dictionaries.  
Works only when `NEXT_PUBLIC_SUPABASE_*` is set; otherwise UI shows config notice.

---

## Files created (main)

- `supabase/migrations/*`, `supabase/config.toml`
- `src/lib/supabase/{client,server,middleware,env}.ts`
- `src/types/database.ts`
- `src/repositories/*`
- `src/services/{auth,wallet,profile,realtime,storage}-service.ts`
- `src/components/providers/auth-provider.tsx`
- `src/components/auth/*`
- `src/app/auth/callback/route.ts`
- `src/app/(public)/{login,register,reset-password,update-password}/page.tsx`
- `src/middleware.ts`
- `.env.example`, `PHASE-2B-REPORT.md`

## Files modified

- `package.json` (+ `@supabase/supabase-js`, `@supabase/ssr`)
- `src/lib/constants.ts` (min reservation helpers)
- `src/components/providers/app-providers.tsx`
- `src/components/layout/site-header.tsx` (auth state + logout)
- `src/i18n/dictionaries/ar.ts`, `en.ts`

---

## Technical decisions

1. **Reservation model** over deposit accounts — scales with concurrent auctions.  
2. **Security definer RPCs** for money moves; client cannot forge wallet updates via RLS.  
3. **Partial unique index** for one open auction per vehicle → safe reschedule after end.  
4. **Hand-written DB types** until project is linked + `supabase gen types`.  
5. **Realtime publication prepared**; not bound to UI yet.  
6. **Mock auction UI still on frontend mocks** until Phase 3 data wiring.

---

## Recommendations before Phase 3

1. Create Supabase project → apply migrations → set env keys.  
2. Configure Auth redirect URLs (`/auth/callback`, `/update-password`).  
3. Seed admin user (`profiles.is_admin = true`) via SQL.  
4. Add **service-role** top-up RPC (no payment gateway yet — manual admin credit).  
5. Wire homepage/auctions to `auction_sessions` + media.  
6. Call `join_auction_session` before first bid; implement outbid/release on end.  
7. Regenerate TypeScript types from live schema.  
8. Harden RLS on bids insert (require active participation).  

---

## How to apply (ops)

```bash
# After supabase CLI login + link
supabase db push
# or run SQL files in dashboard SQL editor in order
```

Copy `.env.example` → `.env.local` with project URL + anon key.
