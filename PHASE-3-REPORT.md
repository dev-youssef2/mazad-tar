# Mazad Tar — Phase 3 Report  
## Vehicle Submission & Review Workflow

## Pages created / updated
| Path | Role |
|------|------|
| `/dashboard` | Seller overview (My Vehicles, Drafts, Pending, Approved, Rejected, Add) |
| `/dashboard/vehicles` | List + status filters |
| `/dashboard/vehicles/new` | Multi-step add form |
| `/dashboard/vehicles/[id]/edit` | Edit draft/rejected |
| `/dashboard/vehicles/[id]` | Read-only view |
| `/admin` | Admin home |
| `/admin/vehicles` | Pending queue |
| `/admin/vehicles/[id]` | Review: info, images, docs, approve/reject + reason + log |

## Components created
- `vehicle-wizard.tsx` — 5-step form (basic → specs → description → media → documents)
- `seller-vehicle-list.tsx`
- `vehicle-status-badge.tsx`
- `admin-pending-list.tsx`
- `admin-vehicle-review.tsx`
- `ui/textarea.tsx`

## Database integration
- Migration `20260725200000_phase3_vehicle_submission.sql`
  - Columns: trim, color, vin, plate_number, transmission, fuel_type, engine, drive_type, description_ar/en, rejection_reason
  - `doc_type` + `registration`
  - Seller update limited to draft/rejected
  - RPC `admin_review_vehicle` → status + `admin_review_logs`
- Status flow: `draft` → `pending_review` → `approved` | `rejected`

## Storage integration
- Images → bucket `vehicle-images` (public URL)
- Documents → `vehicle-documents` (private path; signed URL for admin view)
- Paths: `{userId}/{vehicleId}/{timestamp}-{filename}`

## Validation
- Arabic field errors
- VIN 17 chars (no I/O/Q)
- Min 3 / max 12 images on submit
- Required docs: registration, inspection, ownership
- Draft: light validation; submit: full validation

## Files created
- Migration + vehicle validation/constants
- Repositories (media, documents, admin review) + `vehicle-service`
- Seller/admin UI + pages
- `PHASE-3-REPORT.md`

## Files modified
- Dashboard/admin sidebars & layouts
- `vehicle-repository`, `types/database.ts`

## Not in this phase
Auction scheduling · bidding · wallet · payments · notifications · live updates · analytics

## Before Phase 4
1. Apply Phase 3 migration on Supabase.
2. Set first admin: `update profiles set is_admin = true where email = '...'`.
3. Wire public catalog to `approved` vehicles only.
4. Phase 4: schedule auction sessions from approved inventory.
