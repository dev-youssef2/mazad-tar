# Mazad Tar — Phase 1 Report

**Date:** 2026-07-25  
**Project path:** `C:\Users\Top10\Desktop\mazad-tar`  
**Status:** Phase 1 complete · production build succeeds  

---

## 1. What was delivered

### 1.1 Project initialization
- Next.js **15.5** App Router + TypeScript + `src/` directory
- Tailwind CSS **v4** (`@import "tailwindcss"` + CSS variables design tokens)
- ESLint configured
- Git repository initialized by create-next-app

### 1.2 Dependencies installed
| Package | Purpose |
|---------|---------|
| `framer-motion` | Motion on home hero |
| `next-themes` | Light / dark / system theme |
| `class-variance-authority`, `clsx`, `tailwind-merge` | Shadcn-style variants |
| `lucide-react` | Icons |
| Radix UI primitives | Slot, Dialog stack, Tabs, Label, Separator, Select, Switch, Avatar, Dropdown, ScrollArea |

### 1.3 Design system & UI
Reusable components under `src/components/ui/`:
- `button`, `card`, `badge`, `input`, `label`, `separator`
- `tabs`, `container`, `page-header`, `empty-state`, `skeleton`, `placeholder-page`

Brand tokens (green primary + gold accent + live red) in `globals.css` with **light/dark** support.

### 1.4 i18n & RTL
- Default locale: **Arabic** (`lang=ar`, `dir=rtl`)
- English dictionary ready (`src/i18n/dictionaries/en.ts`)
- `LocaleProvider` + toggle (ع / EN) persists to `localStorage`
- Fonts: **Tajawal** (Arabic) + **Outfit** (Latin)

### 1.5 Layouts & routing
| Layout group | Routes |
|--------------|--------|
| `(public)` | Home, auctions, auction detail, submit vehicle, wallet, how-it-works, about, contact, auth, profile, my-bids, my-vehicles, favorites, notifications, services, help, terms, privacy |
| `(dashboard)` | Seller overview, vehicles, auctions |
| `(admin)` | Admin overview, auctions, vehicles, users, wallet, settings |

Shared chrome: `SiteHeader`, `SiteFooter`, `AdminSidebar`, `DashboardSidebar`, theme + language controls.

### 1.6 Domain UI (mock)
- `AuctionCard`, `AuctionStatusBadge`
- Mock data: `mock/auctions.ts`, `mock/vehicles.ts`, `mock/users.ts`
- Types: `src/types/index.ts` (Vehicle-only; **no plates**)

### 1.7 Explicit non-goals (Phase 1)
- ❌ Supabase project / Auth / DB / Storage / Realtime  
- ❌ Real bidding, payments, wallet charging  
- ❌ Production auth guards  
- ❌ Flutter app  

---

## 2. Folder structure (high level)

```
mazad-tar/
├── components.json          # Shadcn config (manual components)
├── next.config.ts
├── package.json
├── README.md
├── PHASE-1-REPORT.md
├── scripts/
│   └── gen-placeholder-pages.mjs
└── src/
    ├── app/
    │   ├── layout.tsx                 # Root providers + fonts
    │   ├── globals.css
    │   ├── (public)/                  # Marketing + user pages
    │   ├── (dashboard)/               # Seller shell
    │   └── (admin)/                   # Admin shell
    ├── components/
    │   ├── auction/
    │   ├── layout/
    │   ├── providers/
    │   └── ui/
    ├── i18n/
    ├── lib/
    ├── mock/
    └── types/
```

---

## 3. How to run

```bash
cd C:\Users\Top10\Desktop\mazad-tar
npm run dev
```

Open: http://localhost:3000  

```bash
npm run build   # verified green
npm run start
```

---

## 4. What remains (later phases)

| Phase | Focus |
|-------|--------|
| **2** | Supabase project, Auth, core schema (users, vehicles, auctions), storage buckets |
| **3** | Live bidding engine + Realtime + deposit holds |
| **4** | Wallet top-up (Mada / Apple Pay / etc.) |
| **5** | Full admin + seller workflows (approve vehicle, schedule auction) |
| **6** | Flutter mobile app |

---

## 5. Architecture recommendations before Phase 2

1. **Supabase project name:** e.g. `mazad-tar-prod` (separate from Alkhoder).  
2. **Schema first:**  
   - `profiles` (role: individual | dealer | company | admin)  
   - `vehicles` (submission + inspection status)  
   - `auctions` (status, start/end, reserve, current_bid)  
   - `bids` (immutable append-only)  
   - `wallet_accounts` / `wallet_ledger` / `deposits`  
   - **No `plates` tables** — vehicles only.  
3. **RLS from day one** — sellers see own vehicles; admins full access; bids readable per auction.  
4. **IDs:** UUID everywhere; map display numbers separately if needed.  
5. **Images:** Supabase Storage bucket `vehicle-images` with signed uploads.  
6. **Keep mock layer** behind a thin repository interface so Phase 2 swaps data source without rewriting UI.  
7. **Deploy:** Vercel project + env for Supabase URL/anon key (you will create keys manually).

---

## 6. Manual actions for you (when starting Phase 2)

You will need to create (not done in Phase 1):

1. New **Supabase** project for Mazad Tar  
2. (Optional) **Vercel** project linked to a GitHub repo  
3. Copy project URL + anon key into `.env.local` (we will add the file template in Phase 2)

Nothing required from you for Phase 1 beyond opening the app with `npm run dev` if you want to click around.

---

## 7. Quality notes

- `npm run build` completes successfully (31 static routes + dynamic auction detail).  
- Code is production-oriented scaffold: typed models, dictionaries, layout groups, reusable cards.  
- UI is placeholder/mock where business logic belongs in later phases — intentional, not technical debt.

---

**Phase 1 complete.** Ready for your approval before Phase 2 (Supabase + real data).
