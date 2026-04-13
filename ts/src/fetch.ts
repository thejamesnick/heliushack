// fetch.ts — parallel fetch with correct paginationToken pagination

import { gtfa, type Transaction } from './gtfa.js';
import type { TimeChunk } from './classify.js';

// Fetch a single time chunk — paginate using paginationToken until done
async function fetchChunk(address: string, chunk: TimeChunk): Promise<Transaction[]> {
  const txns: Transaction[] = [];
  let paginationToken: string | undefined;

  while (true) {
    const res = await gtfa(address, {
      limit:          100,
      order:          'asc',
      signaturesOnly: false,
      blockTimeGte:   chunk.start,
      blockTimeLte:   chunk.end,
      paginationToken,
    });

    txns.push(...res.data);
    if (!res.paginationToken) break;
    paginationToken = res.paginationToken;
  }

  return txns;
}

// Fire all chunks in parallel, dedup at the end
export async function fetchAllChunks(
  address: string,
  chunks: TimeChunk[]
): Promise<Transaction[]> {
  const results = await Promise.all(
    chunks.map(chunk => fetchChunk(address, chunk))
  );
  return deduplicate(results.flat());
}

function deduplicate(txns: Transaction[]): Transaction[] {
  const seen = new Set<string>();
  return txns.filter(txn => {
    if (seen.has(txn.signature)) return false;
    seen.add(txn.signature);
    return true;
  });
}
