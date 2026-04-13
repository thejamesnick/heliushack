// bench.ts — benchmark against all 3 wallet profiles
// Run: npm run bench
//
// Uses fallback (standard Solana RPC) for local testing
// Competition submission uses gTFA (Helius paid) for full speed

import { fallbackFetch } from './fallback.js';
import { computePnL } from './compute.js';

const WALLETS = {
  sparse:   process.env.WALLET_SPARSE   ?? '',
  busy:     process.env.WALLET_BUSY     ?? '',
  periodic: process.env.WALLET_PERIODIC ?? '',
};

async function bench(label: string, address: string, runs: number = 2): Promise<number> {
  console.log(`\n── ${label} (${address.slice(0, 8)}...) ──`);
  const times: number[] = [];

  for (let i = 0; i < runs; i++) {
    const start = Date.now();
    const txns = await fallbackFetch(address);
    const result = computePnL(address, txns, start);
    times.push(result.latency_ms);
    console.log(`  run ${i + 1}: ${result.latency_ms}ms | ${result.txn_count} txns | PnL: ${result.pnl_sol.toFixed(4)} SOL`);
  }

  const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
  console.log(`  avg: ${avg}ms`);
  return avg;
}

async function main() {
  if (!WALLETS.sparse || !WALLETS.busy || !WALLETS.periodic) {
    console.error('❌ Set WALLET_SPARSE, WALLET_BUSY, WALLET_PERIODIC in .env');
    process.exit(1);
  }

  console.log('🏁 Helius PnL Benchmark (fallback mode — standard RPC)\n');
  console.log('Note: latency here is standard RPC baseline, not gTFA speed.\n');

  const sparseAvg   = await bench('SPARSE',   WALLETS.sparse);
  const busyAvg     = await bench('BUSY',     WALLETS.busy);
  const periodicAvg = await bench('PERIODIC', WALLETS.periodic);

  const overall = Math.round((sparseAvg + busyAvg + periodicAvg) / 3);
  console.log(`\n📊 Overall average: ${overall}ms (standard RPC baseline)`);
  console.log(`🎯 gTFA HACK target: ~230ms`);
  console.log(`⚡ Physics floor:    ~175ms`);
}

main().catch(console.error);
