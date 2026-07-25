# Phase 1.6 — Home Experience Redesign

## What changed
- Homepage is product-first: live → upcoming → vehicles → shortcuts → why (3) → footer.
- Removed marketing hero, stats, categories, how-it-works steps, and bottom CTA band from home.
- Hero is compact with real vehicle image + two short CTAs.
- Auction cards focus on photo, status, countdown, bid, bids, city, year, action.
- Services = navigation shortcuts only. Copy is short and plain.

## Files modified
- `src/app/(public)/page.tsx`
- `src/components/home/hero-section.tsx`
- `src/components/home/section-header.tsx`
- `src/components/home/trust-section.tsx`
- `src/components/home/services-section.tsx` (new)
- `src/components/home/featured-vehicles-section.tsx` (new)
- `src/components/auction/auction-card.tsx`
- `src/components/layout/site-footer.tsx`
- `src/i18n/dictionaries/ar.ts`, `en.ts`

## UI decisions
1. Content density over marketing height.
2. Light borders instead of heavy shadows.
3. Vehicle photography as primary visual.
4. Own identity (teal/primary) — not a Qeemah clone.
5. Unused Phase 1.5 sections left in repo but unlinked from home.

## Before Phase 2
- Real inventory photos and live counts.
- Filters on home (status / city) when data exists.
- Supabase only after schema + deposit rules are locked.
