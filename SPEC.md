# HackLearn Spec — HACK #1 — Helius PnL Speed Run

> thejamesnick HACK Series — Hack #1
> Competition: Solana PnL Speed Run — $1,500 prize

---

## The Problem

Given a wallet address, compute its SOL PnL as fast as possible using RPC only — no indexing, no cached state.

The classic approach (`getSignaturesForAddress` + `getTransaction`) is slow and one-directional. Helius's new `getTransactionsForAddress` (gTFA) lets you fetch from any point in history and parallelize calls — up to 10x faster.

The challenge: you don't know if the wallet is busy, sparse, or periodic. Your algorithm needs to handle all three profiles well.

---

## Winning Condition

> **Fastest correct answer wins.**

Speed without correctness = disqualified. Correctness without speed = loses. We need both.

Most submissions will either:
- Be fast but miss transactions (wrong PnL)
- Be correct but sequential (too slow)

We win by being the only one that's both. Every optimization we make must preserve correctness first.



| Profile | Naive baseline | HACK target | Physics floor (stretch) |
|---|---|---|---|
| Sparse (< 50 txns) | ~500ms | **~100ms** | **~80ms** |
| Busy (1000s of txns) | ~10-30s | **~400ms** | **~300ms** |
| Periodic (bursty) | ~5-15s | **~200ms** | **~150ms** |
| **Average** | **~8-15s** | **~230ms** | **~175ms** |

### How we get there — stack every optimization:
1. **Full parallelism** — all pages fire simultaneously, never sequential
2. **Keep-alive connections** — reuse TCP, skip handshake on every request (~50ms saved each)
3. **Minimal payload** — request only fields needed for PnL, skip everything else
4. **Early exit** — sparse wallet detected on first call, compute immediately, no probe needed
5. **Concurrent probe + fetch** — start fetching while still probing, don't wait
6. **Skip empty ranges** — periodic wallets, detect gaps, never fetch empty time ranges

Build to HACK target first. Then keep pushing until we hit the physics floor. 🔥

---

## The Dirty Trick

**Adaptive parallel binary search.**

Instead of fetching transactions sequentially from newest → oldest, we:

1. **Probe** — fire a small number of parallel requests at different points in history to estimate wallet density
2. **Adapt** — based on probe results, decide the optimal fetch strategy:
   - Sparse wallet → single request, done
   - Busy wallet → parallel chunked fetches across time ranges
   - Periodic wallet → detect gaps, skip empty ranges
3. **Compute** — sum SOL balance changes across all fetched transactions

The key insight: gTFA lets us start from any point and go in any direction. We exploit this to parallelize across time instead of fetching linearly.

---

## Algorithm Design

### Phase 1 — Probe (parallel)
Fire N parallel gTFA requests at evenly spaced time anchors across the wallet's history.
Each probe returns a small batch (limit: 5-10 txns) to check density.

### Phase 2 — Classify
Based on probe results:
- **Empty probes** → sparse wallet, fetch all in one shot
- **Dense probes** → busy wallet, split into parallel chunks
- **Mixed probes** → periodic wallet, fetch only non-empty ranges

### Phase 3 — Fetch (parallel)
Fire parallel gTFA requests for each identified range.
Each request fetches up to 100 txns (max limit).

### Phase 4 — Compute PnL
For each transaction:
- Extract pre/post SOL balances for the target wallet
- Delta = postBalance - preBalance
- Sum all deltas = total PnL

---

## Implementation Strategy

### Language Order
We implement the same algorithm in up to 3 languages. We only move to the next if the current one can't hit the physics floor.

```
TypeScript
  → build → benchmark → optimize until floor
  → at physics floor? YES → submit. NO → port to Go

Go
  → port → benchmark → optimize until floor
  → at physics floor? YES → submit. NO → port to Rust

Rust
  → port → benchmark → optimize until floor
  → submit this, it's the fastest possible
```

### Why This Order
- **TypeScript first** — fastest to build correctly, gets us a working baseline
- **Go second** — better JSON parsing + connection pool control, matches Rust on concurrency
- **Rust third** — only if Go can't hit the floor, fastest possible but slowest to write

### One Algorithm, Three Implementations
`ALGORITHM.md` is the source of truth. All three implementations follow it exactly.
Optimizations discovered in one language get backported to the others.

### Submission
Single file gist. We benchmark all three, submit the fastest correct one.

---

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript | Fast to write, easy to submit as gist |
| RPC | Helius gTFA | The whole point |
| HTTP | Native fetch | Zero deps |
| Parallelism | Promise.all | Simple, effective |

---

## API — getTransactionsForAddress

```
POST https://mainnet.helius-rpc.com/?api-key=<KEY>

{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "getTransactionsForAddress",
  "params": [
    "<WALLET_ADDRESS>",
    {
      "limit": 100,
      "sortOrder": "asc",          // oldest first
      "transactionDetails": "full",
      "filters": {
        "status": "succeeded"
      }
    }
  ]
}
```

Key params:
- `limit` — max 100 per request
- `sortOrder` — `asc` (oldest first) or `desc` (newest first)
- `before` / `after` — pagination cursors (transaction signatures)
- `filters.blockTime.gte/lte` — time range filtering

---

## PnL Computation

For each transaction, find the account index matching the target wallet:
```
delta = transaction.meta.postBalances[i] - transaction.meta.preBalances[i]
```

Sum all deltas across all transactions = total SOL PnL (in lamports, divide by 1e9 for SOL).

Exclude fee payer adjustments — only count balance changes, not fees paid.

---

## Evaluation Profiles

| Profile | Strategy |
|---|---|
| Sparse (< 50 txns) | Single gTFA call, done |
| Busy (1000s of txns) | Parallel chunked fetches |
| Periodic (bursty) | Probe → skip empty ranges → parallel fetch active ranges |

---

## Deliverable

Single TypeScript file (or gist) with:
- `computePnL(address: string, apiKey: string): Promise<PnLResult>`
- Benchmarked against all 3 wallet profiles
- Submitted as gist via DM/reply

---

## Out of Scope

- Token PnL (SOL only)
- Failed transactions (filter to succeeded only)
- UI / frontend
- Caching or indexing
