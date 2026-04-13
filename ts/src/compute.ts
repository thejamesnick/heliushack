// compute.ts — PnL calculation from transactions

import type { Transaction } from './gtfa.js';

export interface PnLResult {
  address: string;
  pnl_sol: number;
  pnl_lamports: number;
  txn_count: number;
  latency_ms: number;
}

export function computePnL(
  address: string,
  txns: Transaction[],
  startTime: number
): PnLResult {
  let pnl_lamports = 0;

  for (const txn of txns) {
    const keys = txn.transaction.message.accountKeys;
    const idx = keys.findIndex(k => k.pubkey === address);
    if (idx === -1) continue;

    const pre  = txn.meta.preBalances[idx]  ?? 0;
    const post = txn.meta.postBalances[idx] ?? 0;
    pnl_lamports += post - pre;
  }

  return {
    address,
    pnl_sol:      pnl_lamports / 1_000_000_000,
    pnl_lamports,
    txn_count:    txns.length,
    latency_ms:   Date.now() - startTime,
  };
}
