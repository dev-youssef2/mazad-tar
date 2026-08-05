# Phase 5 QA profiles

Phase 5 has two deliberately separate validation profiles. Both execute against
the dedicated project configured in `.env.qa`; neither changes Auction Engine
or production authorization rules.

## Developer QA Suite

Run:

```powershell
npm run qa:phase5:preflight
npm run qa:phase5:developer
```

`npm run qa:phase5` is an alias for this profile.

The default profile creates five authenticated fixtures: one seller, one admin
and three reusable buyers. It runs the complete Integration, Realtime, Scheduler,
Security and E2E suites, plus a concurrency correctness smoke check with three
bidders. Auth creation is paced in batches of two.

This profile validates business rules, transaction rollback, winner uniqueness,
RPC permissions, RLS, scheduler recovery and Realtime delivery. It is suitable
for routine development on a Supabase Free QA project. Its latency numbers are
diagnostic only and are not production capacity evidence. Query-plan inspection
is reported as `SKIP` when the Free project does not expose `db_plan_enabled`;
the Production Load profile continues to require it.

Output:

- `qa-reports/PHASE-5-QA-DEVELOPER-REPORT.md`
- `qa-reports/phase5-qa-developer-latest.json`

## Full Production Load Suite

Run only on an isolated load-test project with Auth and database quotas raised:

```powershell
npm run qa:phase5:preflight
npm run qa:phase5:production-load
```

The preserved default matrix uses 10, 50, 100, 250, 500 and 1,000 distinct
authenticated bidders. It measures RPC/serialization latency at every level and
verifies final price, bid count, a single winner and transaction consistency.

This profile is required for production capacity approval. It must not be run
against production or a shared staging project.

Output:

- `qa-reports/PHASE-5-QA-PRODUCTION-LOAD-REPORT.md`
- `qa-reports/phase5-qa-production-load-latest.json`

## Configuration

Required in `.env.qa`:

```env
QA_SUPABASE_URL=https://YOUR_QA_PROJECT.supabase.co
QA_SUPABASE_ANON_KEY=YOUR_QA_ANON_KEY
QA_SUPABASE_SERVICE_ROLE_KEY=YOUR_QA_SERVICE_ROLE_KEY
QA_ALLOW_SHARED_PROJECT=false
```

Optional profile settings:

```env
QA_DEVELOPER_CONCURRENCY_LEVELS=3
QA_PRODUCTION_CONCURRENCY_LEVELS=10,50,100,250,500,1000
QA_AUTH_BATCH_SIZE=2
QA_AUTH_BATCH_DELAY_MS=250
QA_REQUEST_TIMEOUT_MS=15000
QA_TEST_TIMEOUT_MS=120000
```

Changing Developer levels does not weaken the Production Load matrix. Any
Production Load override must be recorded in the resulting report and cannot be
used as evidence for an omitted concurrency level.
