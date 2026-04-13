// fallback.ts — local testing using standard Solana RPC
// Uses getSignaturesForAddress + getTransaction (free, no Helius needed)
// Same output shape as gtfa.ts so the algorithm works identically

import type { Transaction } from './gtfa.js';

if (!process.env.RPC_URL) throw new Error('RPC_URL not set in .env');
const FALLBACK_RPC = process.env.RPC_URL as string;
const HEADERS = { 'Content-Type': 'application/json' };
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

async function rpc(method: string, params: unknown[], retries = 3): Promise<unknown> {
  for (let attempt = 0; attempt < retries; attempt++) {
    const res = await fetch(FALLBACK_RPC, {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    const json = await res.json() as { result?: unknown; error?: { message: string } };
    if (json.error?.message?.includes('Too many requests')) {
      await sleep(500 * (attempt + 1)); // backoff: 500ms, 1000ms, 1500ms
      continue;
    }
    if (json.error) throw new Error(`RPC ${method}: ${json.error.message}`);
    return json.result;
  }
  throw new Error(`RPC ${method}: rate limited after ${retries} retries`);
}

// Get all signatures for address (max 1000 per call, paginate)
async function getAllSignatures(address: string): Promise<string[]> {
  const all: string[] = [];
  let before: string | undefined;

  while (true) {
    const result = await rpc('getSignaturesForAddress', [
      address,
      { limit: 1000, ...(before ? { before } : {}) },
    ]) as Array<{ signature: string; err: unknown }>;

    // Include all txns — filter failed ones later in compute
    all.push(...result.map(s => s.signature));

    if (result.length < 1000) break;
    before = result[result.length - 1].signature;
    await sleep(300); // avoid rate limits on pagination
  }

  return all;
}

// Fetch full transaction by signature
async function getTransaction(sig: string): Promise<Transaction | null> {
  const result = await rpc('getTransaction', [
    sig,
    { encoding: 'json', maxSupportedTransactionVersion: 0 },
  ]) as {
    blockTime: number;
    slot: number;
    meta: { preBalances: number[]; postBalances: number[]; err: unknown };
    transaction: { message: { accountKeys: string[] } };
  } | null;

  if (!result) return null;

  return {
    signature: sig,
    blockTime: result.blockTime,
    slot: result.slot,
    meta: {
      preBalances: result.meta.preBalances,
      postBalances: result.meta.postBalances,
      err: result.meta.err,
    },
    transaction: {
      message: {
        accountKeys: result.transaction.message.accountKeys.map(k => ({
          pubkey: k,
          signer: false,
          writable: false,
        })),
      },
    },
  };
}

// Main fallback: get all txns for address using standard RPC
// Fetches signatures first, then full txns in parallel batches
export async function fallbackFetch(address: string): Promise<Transaction[]> {
  const signatures = await getAllSignatures(address);
  if (signatures.length === 0) return [];

  // Fetch sequentially with delay to respect free tier rate limits
  const txns: Transaction[] = [];
  for (const sig of signatures) {
    const tx = await getTransaction(sig);
    if (tx) txns.push(tx);
    await sleep(100);
  }

  return txns;
}
