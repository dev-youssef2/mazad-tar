# Phase 5 Developer QA Report

Run: `p5_dev_1785637798196_7qg1bp`  
Profile: `developer`  
Scope: Developer validation; verifies correctness but is not production load evidence.  
Started: 2026-08-02T02:29:58.215Z  
Finished: 2026-08-02T02:30:22.507Z

## Summary

- PASS: 32
- FAIL: 1
- SKIP: 1

## Results

| Suite | Test | Status | ms | Detail |
|---|---|---:|---:|---|
| Preflight | Phase 5 RPCs deployed | PASS | 476.4 |  |
| Setup | create isolated role fixtures | PASS | 3390.3 |  |
| Integration | place_bid RPC accepts valid atomic bid | PASS | 124.4 |  |
| Integration | reserve price reported without blocking competition | PASS | 113.0 |  |
| Integration | minimum increment rolls transaction back | PASS | 337.4 |  |
| Integration | seller cannot bid | PASS | 156.4 |  |
| Integration | suspended user is invalid | PASS | 503.7 |  |
| Integration | insufficient deposit is rejected | PASS | 374.7 |  |
| Integration | closed auction rejects bid | PASS | 840.6 |  |
| Integration | duplicate request creates exactly one bid | PASS | 458.1 |  |
| Integration | anti-sniping extends once | PASS | 212.9 |  |
| Integration | seller decision follows state machine | PASS | 220.9 |  |
| Integration | seller can reject through state machine | PASS | 914.4 |  |
| Concurrency | 3 concurrent bidders | PASS | 1106.3 |  |
| Realtime | multiple clients receive price, count and history | PASS | 2076.6 |  |
| Scheduler | opens scheduled auction | PASS | 662.7 |  |
| Scheduler | closes auction without bids | PASS | 884.0 |  |
| Scheduler | seller timeout rejects through state machine | FAIL | 1100.2 | seller_timeout_scheduler_error:[{"job":"seller_timeout","error":"not_authenticated","session_id":"262e8493-8a52-402e-a4e9-b6415cc223e2"}]

1 !== 0
 |
| Scheduler | payment timeout forfeits buyer | PASS | 1386.6 |  |
| Scheduler | retry is idempotent and poison jobs do not block batch | PASS | 1743.3 |  |
| Security | anonymous cannot bid | PASS | 94.3 |  |
| Security | authenticated buyer cannot insert directly | PASS | 98.7 |  |
| Security | anonymous cannot insert a bid directly | PASS | 96.1 |  |
| Security | seller cannot insert a bid directly | PASS | 107.5 |  |
| Security | admin cannot insert a bid directly | PASS | 89.8 |  |
| Security | service role cannot insert a bid directly | PASS | 119.8 |  |
| Security | buyer cannot forge participation deposit | PASS | 97.8 |  |
| Security | buyer cannot invoke scheduler | PASS | 96.9 |  |
| Security | buyer cannot read another wallet | PASS | 89.7 |  |
| Security | suspended buyer cannot reactivate own account | PASS | 258.8 |  |
| Security | service role executes scheduler | PASS | 144.5 |  |
| Performance | bid index plan available | SKIP | 0.0 | Skipped on Developer QA: db_plan_unavailable:None of these media types are available: application/vnd.pgrst.plan+text; for="application/json" |
| E2E | seller → approval → auction → join → bid → outbid → end → accept → settlement obligations | PASS | 1411.3 |  |
| Cleanup | remove isolated QA fixtures | PASS | 3684.4 |  |

## Metrics

```json
{
  "profile": {
    "name": "developer",
    "concurrency_levels": [
      3
    ],
    "maximum_authenticated_buyers": 3,
    "production_load_evidence": false
  },
  "concurrency_3": {
    "accepted": 1,
    "rejected_as_stale": 2,
    "rpc_and_lock_latency_ms": {
      "count": 3,
      "min": 89.14199999999983,
      "p50": 93.60349999999926,
      "p95": 93.79060000000027,
      "p99": 93.79060000000027,
      "max": 93.79060000000027,
      "average": 92.17869999999978
    }
  },
  "realtime_delay_ms": 475.3289999999997,
  "scheduler_runtime_ms": 139.7383000000009
}
```

## Known issues

- [Scheduler] seller timeout rejects through state machine: seller_timeout_scheduler_error:[{"job":"seller_timeout","error":"not_authenticated","session_id":"262e8493-8a52-402e-a4e9-b6415cc223e2"}]

1 !== 0

- Developer QA cannot inspect query plans because db_plan_enabled is unavailable; Production Load must provide database plan telemetry.
