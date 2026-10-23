# Phase 5 Developer QA Report

Run: `p5_dev_1786154814682_k36rij`  
Profile: `developer`  
Scope: Developer validation; verifies correctness but is not production load evidence.  
Started: 2026-08-08T02:06:54.703Z  
Finished: 2026-08-08T02:07:30.958Z

## Summary

- PASS: 31
- FAIL: 2
- SKIP: 1

## Results

| Suite | Test | Status | ms | Detail |
|---|---|---:|---:|---|
| Preflight | Phase 5 RPCs deployed | PASS | 392.1 |  |
| Setup | create isolated role fixtures | PASS | 3201.3 |  |
| Integration | place_bid RPC accepts valid atomic bid | PASS | 116.7 |  |
| Integration | reserve price reported without blocking competition | PASS | 92.6 |  |
| Integration | minimum increment rolls transaction back | PASS | 341.8 |  |
| Integration | seller cannot bid | PASS | 120.7 |  |
| Integration | suspended user is invalid | PASS | 474.8 |  |
| Integration | insufficient deposit is rejected | PASS | 361.8 |  |
| Integration | closed auction rejects bid | PASS | 840.5 |  |
| Integration | duplicate request creates exactly one bid | PASS | 550.6 |  |
| Integration | anti-sniping extends once | PASS | 317.1 |  |
| Integration | seller decision follows state machine | PASS | 229.9 |  |
| Integration | seller can reject through state machine | PASS | 978.5 |  |
| Concurrency | 3 concurrent bidders | PASS | 1209.3 |  |
| Realtime | multiple clients receive price, count and history | FAIL | 12072.6 | wait_timeout |
| Scheduler | opens scheduled auction | PASS | 1187.0 |  |
| Scheduler | closes auction without bids | PASS | 819.6 |  |
| Scheduler | seller timeout rejects through state machine | FAIL | 1092.9 | seller_timeout_scheduler_error:[{"job":"seller_timeout","error":"not_authenticated","session_id":"7ad2855d-2a4e-4674-81f1-80072d8cd42d"}]

1 !== 0
 |
| Scheduler | payment timeout forfeits buyer | PASS | 2058.7 |  |
| Scheduler | retry is idempotent and poison jobs do not block batch | PASS | 1986.8 |  |
| Security | anonymous cannot bid | PASS | 80.2 |  |
| Security | authenticated buyer cannot insert directly | PASS | 112.4 |  |
| Security | anonymous cannot insert a bid directly | PASS | 127.9 |  |
| Security | seller cannot insert a bid directly | PASS | 91.9 |  |
| Security | admin cannot insert a bid directly | PASS | 95.2 |  |
| Security | service role cannot insert a bid directly | PASS | 119.3 |  |
| Security | buyer cannot forge participation deposit | PASS | 92.0 |  |
| Security | buyer cannot invoke scheduler | PASS | 101.2 |  |
| Security | buyer cannot read another wallet | PASS | 94.7 |  |
| Security | suspended buyer cannot reactivate own account | PASS | 259.4 |  |
| Security | service role executes scheduler | PASS | 168.9 |  |
| Performance | bid index plan available | SKIP | 0.0 | Skipped on Developer QA: db_plan_unavailable:None of these media types are available: application/vnd.pgrst.plan+text; for="application/json" |
| E2E | seller → approval → auction → join → bid → outbid → end → accept → settlement obligations | PASS | 1641.7 |  |
| Cleanup | remove isolated QA fixtures | PASS | 3995.8 |  |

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
    "accepted": 2,
    "rejected_as_stale": 1,
    "rpc_and_lock_latency_ms": {
      "count": 3,
      "min": 108.91189999999915,
      "p50": 109.03429999999935,
      "p95": 126.33359999999993,
      "p99": 126.33359999999993,
      "max": 126.33359999999993,
      "average": 114.75993333333281
    }
  },
  "scheduler_runtime_ms": 154.28299999999945
}
```

## Known issues

- [Realtime] multiple clients receive price, count and history: wait_timeout
- [Scheduler] seller timeout rejects through state machine: seller_timeout_scheduler_error:[{"job":"seller_timeout","error":"not_authenticated","session_id":"7ad2855d-2a4e-4674-81f1-80072d8cd42d"}]

1 !== 0

- Developer QA cannot inspect query plans because db_plan_enabled is unavailable; Production Load must provide database plan telemetry.
