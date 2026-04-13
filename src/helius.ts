import { HeliusGetTransactionsOptions, RPCResponse, GetTransactionsData } from './types';

// The endpoint defaults to mainnet
const HELIUS_RPC_URL = process.env.HELIUS_RPC_URL || "https://mainnet.helius-rpc.com/";
const HELIUS_API_KEY = process.env.HELIUS_API_KEY; // Only needed if URL doesn't have it

export class HeliusClient {
  private url: string;
  private idCounter: number = 1;

  constructor() {
    let url = HELIUS_RPC_URL;
    if (HELIUS_API_KEY && !url.includes("api-key")) {
       const sep = url.includes("?") ? "&" : "?";
       url += `${sep}api-key=${HELIUS_API_KEY}`;
    }
    this.url = url;
  }

  /**
   * Exponential backoff retry wrapper
   */
  private async fetchWithRetry<T>(body: any, maxRetries = 5): Promise<RPCResponse<T>> {
    let retries = 0;
    while (true) {
      try {
        const response = await fetch(this.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });

        if (response.status === 429) {
          throw new Error("Rate limit exceeded");
        }

        if (!response.ok) {
           const errText = await response.text();
           throw new Error(`HTTP Error ${response.status}: ${errText}`);
        }

        const data: RPCResponse<T> = await response.json();
        if (data.error) {
           // We might want to handle specific RPC errors for retries later
           throw new Error(`RPC Error ${data.error.code}: ${data.error.message}`);
        }

        return data;
      } catch (error: any) {
        if (retries >= maxRetries) {
          throw error;
        }

        // Wait exponentially: 500ms, 1s, 2s, 4s, 8s...
        const waitMs = Math.pow(2, retries) * 500;
        await new Promise(resolve => setTimeout(resolve, waitMs));
        retries++;
      }
    }
  }

  async getTransactionsForAddress(
    address: string,
    options?: HeliusGetTransactionsOptions
  ): Promise<GetTransactionsData> {
    const params: any[] = [address];
    if (options) {
      params.push(options);
    }

    const reqBody = {
      jsonrpc: "2.0",
      id: (this.idCounter++).toString(),
      method: "getTransactionsForAddress",
      params: params
    };

    const res = await this.fetchWithRetry<GetTransactionsData>(reqBody);
    return res.result!;
  }
}
