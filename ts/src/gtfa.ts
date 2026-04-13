// gTFA wrapper — getTransactionsForAddress
// Single HTTP call with keep-alive, minimal fields
// Limits: 100 with full details, 1000 with signatures only

export interface TxAccount {
  pubkey: string;
  signer: boolean;
  writable: boolean;
}

export interface TxMeta {
  preBalances: number[];
  postBalances: number[];
  err: unknown | null;
}

export interface TxMessage {
  accountKeys: TxAccount[];
}

export interface TxInner {
  message: TxMessage;
}

export interface Transaction {
  signature: string;
  blockTime: number;
  slot: number;
  meta: TxMeta;
  transaction: TxInner;
}

export interface GtfaOptions {
  limit?: number;
  order?: 'asc' | 'desc';
  paginationToken?: string;  // from previous response result.paginationToken
  blockTimeGte?: number;
  blockTimeLte?: number;
  signaturesOnly?: boolean;
}

if (!process.env.RPC_URL) throw new Error('RPC_URL not set in .env');
const RPC_URL = process.env.RPC_URL as string;

const HEADERS = {
  'Content-Type': 'application/json',
  'Connection': 'keep-alive',
};

export async function gtfa(address: string, opts: GtfaOptions = {}): Promise<{ data: Transaction[]; paginationToken?: string }> {
  const params: Record<string, unknown> = {
    limit: opts.limit ?? (opts.signaturesOnly ? 1000 : 100),
    sortOrder: opts.order ?? 'desc',
    // signatures only = minimal payload, up to 1000 per call
    transactionDetails: opts.signaturesOnly ? 'none' : 'full',
    filters: {
      status: 'succeeded',
      ...(opts.blockTimeGte !== undefined || opts.blockTimeLte !== undefined
        ? { blockTime: {
            ...(opts.blockTimeGte !== undefined ? { gte: opts.blockTimeGte } : {}),
            ...(opts.blockTimeLte !== undefined ? { lte: opts.blockTimeLte } : {}),
          }}
        : {}),
    },
    ...(opts.paginationToken ? { paginationToken: opts.paginationToken } : {}),
  };

  const body = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'getTransactionsForAddress',
    params: [address, params],
  });

  const res = await fetch(RPC_URL, {
    method: 'POST',
    headers: HEADERS,
    body,
  });

  if (!res.ok) throw new Error(`gTFA HTTP ${res.status}: ${await res.text()}`);

  const json = await res.json() as {
    result?: { data: Transaction[]; paginationToken?: string };
    error?: { message: string }
  };
  if (json.error) throw new Error(`gTFA RPC error: ${json.error.message}`);

  return {
    data: json.result?.data ?? [],
    paginationToken: json.result?.paginationToken,
  };
}
