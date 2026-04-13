// classify.ts — probe logic, density detection, chunk building
// Takes first call results and decides the fetch strategy

import type { Transaction } from './gtfa.js';

export type WalletProfile = 'sparse' | 'small' | 'busy' | 'periodic';

export interface TimeChunk {
  start: number; // blockTime gte
  end: number;   // blockTime lte
}

export function classify(firstCount: number): WalletProfile {
  if (firstCount < 100) return 'sparse';
  return 'busy'; // refined to 'periodic' after probe
}

export function detectPeriodic(
  newestTxns: Transaction[],
  middleTxns: Transaction[],
  oldestTime: number,
  newestTime: number
): boolean {
  if (middleTxns.length === 0) return true; // empty middle = definitely periodic

  const timeRange = newestTime - oldestTime;
  if (timeRange === 0) return false;

  // Edge density: 100 txns in the last 10% of time range
  const edgeDensity = 100 / (timeRange * 0.1);
  // Middle density: middleTxns.length in 50% of time range
  const middleDensity = middleTxns.length / (timeRange * 0.5);

  return middleDensity < edgeDensity * 0.2;
}

export function buildTimeChunks(
  oldestTime: number,
  newestTime: number,
  chunkCount: number = 10
): TimeChunk[] {
  const slice = Math.floor((newestTime - oldestTime) / chunkCount);
  const chunks: TimeChunk[] = [];

  for (let i = 0; i < chunkCount; i++) {
    chunks.push({
      start: oldestTime + i * slice,
      end: i === chunkCount - 1 ? newestTime : oldestTime + (i + 1) * slice - 1,
    });
  }

  return chunks;
}

export function buildPeriodicChunks(
  oldestTime: number,
  newestTime: number,
  newestTxns: Transaction[],
  middleTxns: Transaction[]
): TimeChunk[] {
  const timeRange = newestTime - oldestTime;
  const chunks: TimeChunk[] = [];

  // Always include the oldest window
  chunks.push({
    start: oldestTime,
    end: oldestTime + Math.floor(timeRange * 0.1),
  });

  // Include middle window only if it had activity
  if (middleTxns.length > 0) {
    chunks.push({
      start: middleTxns[0].blockTime,
      end: middleTxns[middleTxns.length - 1].blockTime + 1,
    });
  }

  // Always include the newest window (we know it's active)
  const newestWindowStart = newestTxns[newestTxns.length - 1]?.blockTime ?? newestTime - Math.floor(timeRange * 0.1);
  chunks.push({
    start: newestWindowStart,
    end: newestTime,
  });

  return chunks;
}
