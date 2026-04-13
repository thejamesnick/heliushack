// index.ts — orchestrates the full algorithm
// Phase 1: first call → classify
// Phase 2: early exit if sparse
// Phase 3: probe if busy/periodic
// Phase 4: classify → build chunks
// Phase 5: parallel fetch
// Phase 6: compute PnL

import { gtfa } from './gtfa.js';
import {
  detectPeriodic,
  buildTimeChunks,
  buildPeriodicChunks,
} from './classify.js';
import { fetchAllChunks } from './fetch.js';
import { computePnL, type PnLResult } from './compute.js';

export async function solPnL(address: string): Promise<PnLResult> {
  const startTime = Date.now();

  // ── PHASE 1: first call ──────────────────────────────────────
  const firstRes = await gtfa(address, { limit: 100, order: 'desc' });
  const first = firstRes.data;

  // ── PHASE 2: early exit — sparse wallet ─────────────────────
  if (first.length < 100) {
    return computePnL(address, first, startTime);
  }

  // ── PHASE 3: probe — fire 2 parallel requests ───────────────
  const newestTime = first[0].blockTime;
  const midTime    = Math.floor(newestTime / 2);

  const [oldestRes, middleRes] = await Promise.all([
    gtfa(address, { limit: 1, order: 'asc' }),
    gtfa(address, {
      limit:        20,
      order:        'asc',
      blockTimeGte: midTime - 86400 * 30,
      blockTimeLte: midTime + 86400 * 30,
    }),
  ]);

  const oldestResult = oldestRes.data;
  const middleResult = middleRes.data;

  // ── PHASE 4: classify ────────────────────────────────────────
  const oldestTime = oldestResult[0]?.blockTime ?? newestTime - 86400 * 365;

  if (first.length < 200 && oldestResult.length < 2) {
    const allRes = await gtfa(address, {
      limit:        100,
      order:        'asc',
      blockTimeGte: oldestTime,
      blockTimeLte: newestTime,
    });
    return computePnL(address, allRes.data, startTime);
  }

  const isPeriodic = detectPeriodic(first, middleResult, oldestTime, newestTime);

  const chunks = isPeriodic
    ? buildPeriodicChunks(oldestTime, newestTime, first, middleResult)
    : buildTimeChunks(oldestTime, newestTime, 10);

  // ── PHASE 5: parallel fetch ──────────────────────────────────
  const allTxns = await fetchAllChunks(address, chunks);

  // ── PHASE 6: compute PnL ────────────────────────────────────
  return computePnL(address, allTxns, startTime);
}
