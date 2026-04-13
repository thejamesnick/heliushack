export interface HeliusGetTransactionsOptions {
  transactionDetails?: "signatures" | "full";
  sortOrder?: "asc" | "desc";
  commitment?: "confirmed" | "finalized";
  minContextSlot?: number;
  limit?: number;
  paginationToken?: string;
  encoding?: "json" | "jsonParsed" | "base58" | "base64";
  maxSupportedTransactionVersion?: number;
  filters?: {
    slot?: { gte?: number; gt?: number; lte?: number; lt?: number };
    blockTime?: { gte?: number; gt?: number; lte?: number; lt?: number; eq?: number };
    signature?: { gte?: string; gt?: string; lte?: string; lt?: string };
    status?: "succeeded" | "failed" | "any";
    tokenAccounts?: "none" | "balanceChanged" | "all";
  };
}

export interface RPCResponse<T> {
  jsonrpc: "2.0";
  id: string | number;
  result?: T;
  error?: {
    code: number;
    message: string;
  };
}

export interface GetTransactionsData {
  data: TransactionData[];
  paginationToken?: string;
}

export interface TransactionData {
  signature: string;
  slot: number;
  transactionIndex: number;
  err: any | null;
  memo: string | null;
  blockTime: number | null;
  confirmationStatus: "confirmed" | "finalized";
  // These fields are only present if transactionDetails="full"
  transaction?: any;
  meta?: any;
}
