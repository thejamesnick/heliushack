# Solana PnL Speed Run Solution

This is a TypeScript solution for the Helius Solana PnL Speed Run competition. It uses the new `getTransactionsForAddress` JSON RPC method to efficiently calculate a wallet's SOL PnL.

The algorithm uses a divide-and-conquer strategy, querying the latest and earliest transactions to determine the timespan of activity, then dividing this timespan into concurrent chunks that are processed in parallel, exploiting the bidirectional capabilities of the endpoint.

## Run

```bash
npm install
npx tsx src/index.ts <solana_wallet_address>
```

You can optionally provide your Helius API Key using an environment variable: `HELIUS_API_KEY="your-key-here"`.
