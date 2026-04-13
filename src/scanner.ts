import { HeliusClient } from './helius';
import { TransactionData } from './types';
import { computeTransactionSolPnl } from './pnl';

// To achieve the lowest latency, we'll divide the timeline into chunks and scan them concurrently.
// Given getTransactionsForAddress allows us to fetch chunks by time, we can probe the wallet's first and last tx.

export class Scanner {
  private client: HeliusClient;

  constructor(client: HeliusClient) {
    this.client = client;
  }

  public async scanPnL(walletAddress: string): Promise<number> {
    let totalPnl = 0;

    // First, let's get the most recent transaction to find the latest blockTime
    const latestTxReq = await this.client.getTransactionsForAddress(walletAddress, {
      transactionDetails: "signatures",
      limit: 1,
      sortOrder: "desc"
    });

    if (!latestTxReq.data || latestTxReq.data.length === 0) {
      return 0; // No transactions
    }

    const latestTx = latestTxReq.data[0];
    const latestTime = latestTx.blockTime;

    // Next, let's get the earliest transaction to find the first blockTime
    const earliestTxReq = await this.client.getTransactionsForAddress(walletAddress, {
      transactionDetails: "signatures",
      limit: 1,
      sortOrder: "asc"
    });

    const earliestTx = earliestTxReq.data[0];
    const earliestTime = earliestTx.blockTime;

    if (!latestTime || !earliestTime) {
       // Fallback to basic pagination if times are null (extremely rare)
       return this.scanPnLPagination(walletAddress);
    }

    // Now we have the time range. We can partition the time into multiple concurrent workers.
    const TIME_CHUNKS = 10;
    const timeStep = Math.floor((latestTime - earliestTime) / TIME_CHUNKS);

    if (timeStep <= 0) {
      // Very small time window, just use basic pagination
      return this.scanPnLPagination(walletAddress);
    }

    const promises: Promise<number>[] = [];

    for (let i = 0; i < TIME_CHUNKS; i++) {
      const chunkStart = earliestTime + i * timeStep;
      // For the last chunk, go exactly up to latestTime
      const chunkEnd = i === TIME_CHUNKS - 1 ? latestTime : earliestTime + (i + 1) * timeStep - 1;

      promises.push(this.scanTimeRange(walletAddress, chunkStart, chunkEnd));
    }

    const results = await Promise.all(promises);
    totalPnl = results.reduce((acc, val) => acc + val, 0);

    return totalPnl;
  }

  private async scanTimeRange(walletAddress: string, startTime: number, endTime: number): Promise<number> {
    let pnl = 0;
    let paginationToken: string | undefined = undefined;

    while (true) {
      const txReq = await this.client.getTransactionsForAddress(walletAddress, {
        transactionDetails: "full",
        limit: 100, // max for full is 100
        sortOrder: "desc",
        encoding: "jsonParsed",
        filters: {
          blockTime: { gte: startTime, lte: endTime }
        },
        paginationToken
      });

      const txs = txReq.data;
      if (!txs || txs.length === 0) {
        break;
      }

      for (const tx of txs) {
        pnl += computeTransactionSolPnl(walletAddress, tx);
      }

      if (txReq.paginationToken) {
        paginationToken = txReq.paginationToken;
      } else {
        break;
      }
    }

    return pnl;
  }

  private async scanPnLPagination(walletAddress: string): Promise<number> {
    let pnl = 0;
    let paginationToken: string | undefined = undefined;

    while (true) {
      const txReq = await this.client.getTransactionsForAddress(walletAddress, {
        transactionDetails: "full",
        limit: 100,
        sortOrder: "desc",
        encoding: "jsonParsed",
        paginationToken
      });

      const txs = txReq.data;
      if (!txs || txs.length === 0) {
        break;
      }

      for (const tx of txs) {
        pnl += computeTransactionSolPnl(walletAddress, tx);
      }

      if (txReq.paginationToken) {
        paginationToken = txReq.paginationToken;
      } else {
        break;
      }
    }

    return pnl;
  }
}
