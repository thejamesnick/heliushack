# PnL Algorithm — Pseudocode

> Language-agnostic source of truth.
> TypeScript first → Go → Rust. Optimize each to floor before moving on.
> Code follows this. Not the other way around.

---

## Core Insight

> We have NO idea how sparse or dense the wallet is upfront.
> The algorithm must adapt to the wallet — not assume anything.
> The best search strategy across the entire spectrum wins.

Three things we must never forget:
1. "no idea how sparse or dense" — probe must be correct or everything falls apart
2. "lowest average latency across ALL THREE profiles" — fast on busy but slow on sparse = loses
3. "best search strategy" — everyone will parallelize, we win on decision logic

---

## Core Idea

```
first call (free) → classify immediately
  → sparse?   → already have everything, compute NOW  (1 request total)
  → small?    → one more fetch gets everything         (2 requests total)
  → busy?     → probe with blockTime range, parallel chunk fetch
  → periodic? → probe detects gaps, skip empty ranges, parallel fetch active only
```

---

## Why blockTime Not Signature Cursors For Chunking

Signatures are not sequential numbers — we can't do math on them to split ranges.
blockTime (unix timestamp) IS a number — we can divide it evenly into N ranges.
gTFA supports `filters.blockTime.gte` and `filters.blockTime.lte` — use these for chunks.
Signature cursors (`before`/`after`) are only used for pagination within a single range.

---

## Full Pseudocode

```
function computePnL(address, apiKey):

  start_time = now()

  // ─── PHASE 1: FIRST CALL (free classification) ────────────────
  // Fetch newest 100 txns — max limit, DESC order
  // This call is unavoidable — we need at least one call
  // It also gives us the newest blockTime for range calculation

  first = gTFA(address, {
    limit:  100,
    order:  DESC,
    filter: { status: "succeeded" }
  })


  // ─── PHASE 2: EARLY EXIT — sparse wallet ──────────────────────
  // Got < 100 results? We have EVERYTHING.
  // No probe. No chunking. One request total.
  // This is the fastest possible path — pure network latency.

  if first.length < 100:
    return computePnLFromTxns(address, first, elapsed(start_time))


  // ─── PHASE 3: PROBE — busy or periodic wallet ─────────────────
  // Got exactly 100 → there are more transactions.
  // We need to know:
  //   a) When did this wallet's history START? (oldest blockTime)
  //   b) Is activity evenly distributed or bursty? (periodic detection)
  //
  // Fire 2 parallel requests:
  //   - oldest: ASC order, limit 1 → gives us the very first transaction's blockTime
  //   - middle: fetch txns around the midpoint blockTime → density check
  //
  // newest_time = first[0].blockTime  (we already have this from Phase 1)
  // We do NOT need to re-fetch newest — we have it.

  newest_time = first[0].blockTime

  [oldest_result, middle_result] = parallel_fetch([
    gTFA(address, {
      limit:  1,
      order:  ASC,
      filter: { status: "succeeded" }
    }),
    gTFA(address, {
      limit:  20,
      order:  ASC,
      filter: {
        status:    "succeeded",
        blockTime: {
          gte: newest_time - ((newest_time - 0) / 2),  // rough midpoint
          lte: newest_time - ((newest_time - 0) / 4)
        }
      }
    })
  ])

  oldest_time = oldest_result[0].blockTime
  time_range  = newest_time - oldest_time


  // ─── PHASE 4: CLASSIFY ────────────────────────────────────────

  // Periodic detection:
  // If middle sample is very sparse relative to the edges → bursty wallet
  // Edge density = 100 txns in last slice of time_range/10
  // Middle density = middle_result.length in time_range/2
  // If middle is < 20% of expected → periodic

  edge_density   = 100 / (time_range / 10)
  middle_density = middle_result.length / (time_range / 2)
  is_periodic    = middle_density < edge_density * 0.2

  if is_periodic:
    // Only fetch time windows where we saw activity
    // Use probe results to identify active blockTime ranges
    // Skip ranges where middle_result was empty
    chunks = buildPeriodicChunks(oldest_time, newest_time, first, middle_result)
  else:
    // Busy wallet — divide full time range into N equal slices
    // Use blockTime filters, not signature cursors
    chunks = buildTimeChunks(oldest_time, newest_time, chunk_count=10)


  // ─── PHASE 5: PARALLEL FETCH ──────────────────────────────────
  // Fire ALL chunks simultaneously — NEVER sequential
  // Each chunk is a blockTime range — no cursor dependency between chunks
  // This is safe to fully parallelize

  chunk_results = parallel_fetch(
    chunks.map(chunk => gTFA(address, {
      limit:  100,
      order:  ASC,
      filter: {
        status:    "succeeded",
        blockTime: { gte: chunk.start, lte: chunk.end }
      }
    }))
  )

  // Handle pagination within each chunk
  // If any chunk returned exactly 100 → there may be more in that range
  // Re-fetch those chunks with pagination cursor until < 100 returned

  all_txns = []
  for each (chunk, result) in zip(chunks, chunk_results):
    all_txns.extend(result)
    cursor = last signature in result
    while result.length == 100:
      result = gTFA(address, {
        limit:  100,
        order:  ASC,
        after:  cursor,
        filter: {
          status:    "succeeded",
          blockTime: { gte: chunk.start, lte: chunk.end }
        }
      })
      all_txns.extend(result)
      cursor = last signature in result

  all_txns = deduplicate(all_txns)  // remove any overlap at chunk boundaries


  // ─── PHASE 6: COMPUTE PnL ─────────────────────────────────────
  return computePnLFromTxns(address, all_txns, elapsed(start_time))


// ─── HELPERS ──────────────────────────────────────────────────────

function computePnLFromTxns(address, txns, latency_ms):
  pnl_lamports = 0

  for each txn in txns:
    // Find the index of our target address in accountKeys
    account_index = txn.transaction.message.accountKeys.indexOf(address)
    if account_index == -1: continue  // address not in this txn

    pre  = txn.meta.preBalances[account_index]
    post = txn.meta.postBalances[account_index]
    pnl_lamports += (post - pre)

  return {
    address:      address,
    pnl_sol:      pnl_lamports / 1_000_000_000,
    pnl_lamports: pnl_lamports,
    txn_count:    txns.length,
    latency_ms:   latency_ms
  }


function buildTimeChunks(oldest_time, newest_time, chunk_count):
  // Divide the full time range into chunk_count equal slices
  // Returns array of { start: unixtime, end: unixtime }
  slice = (newest_time - oldest_time) / chunk_count
  return [
    { start: oldest_time + (i * slice), end: oldest_time + ((i+1) * slice) }
    for i in 0..chunk_count-1
  ]


function buildPeriodicChunks(oldest_time, newest_time, newest_txns, middle_txns):
  // We know activity exists at:
  //   - the newest end (we have 100 txns there)
  //   - wherever middle_txns has results
  // Build chunks only around those active windows
  // Skip the middle range if it was empty
  active_ranges = []
  if middle_txns.length > 0:
    active_ranges.add({ start: middle_txns[0].blockTime, end: middle_txns[-1].blockTime })
  active_ranges.add({ start: newest_txns[-1].blockTime, end: newest_time })
  active_ranges.add({ start: oldest_time, end: oldest_time + (newest_time - oldest_time) / 10 })
  return active_ranges


function deduplicate(txns):
  // Remove duplicate signatures (can occur at chunk boundaries)
  seen = Set()
  return txns.filter(txn => seen.add(txn.signature))
```

---

## Key API Limits — Critical

```
transactionDetails: "full"  → max 100 per call  (has preBalances/postBalances)
transactionDetails: "none"  → max 1000 per call (signatures + blockTime only)
```

We exploit BOTH:
- Use "none" (1000/call) to discover all signatures and cursors fast
- Use "full" (100/call) in parallel to get the balance data we need for PnL
- For sparse wallets: skip this entirely, first call gives us everything

```
Sparse   (< 100 txns):   1 request  ← early exit, zero probe overhead
Small    (100-200 txns):  2 requests ← first + one full ASC fetch
Busy     (1000s txns):    3 (probe) + 10 parallel chunks + pagination if needed
Periodic (bursty):        3 (probe) + 2-3 parallel active chunks only
```

---

## Correctness Guarantees

```
1. Early exit    — only when first.length < 100, meaning we have ALL txns
2. Chunk overlap — deduplicate by signature, no double-counting
3. Pagination    — any chunk returning exactly 100 is re-fetched until done
4. Filter        — succeeded only, matches competition requirement
5. Account index — always look up address in accountKeys, never assume index 0
```

---

## Optimizations — Stack In Order

```
1. Early exit      — sparse detected on first call, compute immediately
2. blockTime range — divide by time not signatures, safe to fully parallelize
3. Connection pool — reuse TCP connections across all parallel requests
4. Minimal fields  — only request accountKeys, preBalances, postBalances, blockTime
5. Dedup           — deduplicate by signature at chunk boundaries
6. Pagination      — only re-fetch chunks that hit the 100 limit
```

---

## Implementation Order

```
TypeScript → optimize to floor → still above? → Go
Go         → optimize to floor → still above? → Rust
Rust       → optimize to floor → submit winner
```

---

## Expected Latency Per Profile

```
Sparse:
  Phase 1 (first call):       ~100ms
  Phase 2 (early exit):       ~0ms
  Total:                      ~100ms  ← one round trip

Small:
  Phase 1 (first call):       ~100ms
  Phase 4 (one ASC fetch):    ~100ms
  Total:                      ~200ms

Busy:
  Phase 1 (first call):       ~100ms
  Phase 3 (probe, parallel):  ~100ms
  Phase 5 (10 parallel):      ~150ms
  Phase 6 (compute):          ~2ms
  Total:                      ~350ms

Periodic:
  Phase 1 (first call):       ~100ms
  Phase 3 (probe, parallel):  ~100ms
  Phase 5 (2-3 chunks):       ~100ms
  Total:                      ~200ms

Average across all profiles:  ~210ms
```
