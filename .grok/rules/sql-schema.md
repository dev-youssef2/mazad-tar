# SQL workflow — Mazad Tar

When changing database SQL:

1. **Always** add a new file under `supabase/migrations/` (timestamped).
2. **Always** run `npm run schema:sync` so `supabase/schema.sql` is regenerated.
3. The user pastes **only** `supabase/schema.sql` into Supabase SQL Editor.
4. Never tell the user to paste individual migration files for a full apply.
5. If tables/columns/RLS change, update `scripts/_schema_tables.sql` and/or `scripts/_schema_rls.sql` so the snapshot stays correct; future migrations after Phase 3.6 baseline are auto-appended by the sync script.

## Safe full paste (mandatory)

`CREATE TABLE IF NOT EXISTS` **never** adds new columns to an existing table.

For every new column on an existing table:

1. Put `ALTER TABLE ... ADD COLUMN IF NOT EXISTS ...` in the migration.
2. Mirror the same `ADD COLUMN IF NOT EXISTS` in `scripts/_schema_tables.sql` **immediately after** the `CREATE TABLE` and **before** any `CREATE INDEX` / policy / trigger that references the column.
3. Prefer one column per `ALTER` statement (no multi-column ALTER with CHECKs that break re-runs).
4. Indexes: always `CREATE INDEX IF NOT EXISTS` after the ensure-columns block.
5. After any schema change: `npm run schema:sync`, then the user pastes the full regenerated `schema.sql` once.
