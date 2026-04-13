import { HeliusClient } from './helius';
import { Scanner } from './scanner';

async function main() {
  const address = process.argv[2];

  if (!address) {
    console.error("Usage: tsx src/index.ts <solana_wallet_address>");
    process.exit(1);
  }

  const client = new HeliusClient();
  const scanner = new Scanner(client);

  const start = Date.now();
  try {
    const pnl = await scanner.scanPnL(address);
    const end = Date.now();

    console.log(`Address: ${address}`);
    console.log(`SOL PnL: ${pnl.toFixed(9)} SOL`);
    console.log(`Latency: ${end - start}ms`);
  } catch (err: any) {
    console.error("Failed to compute PnL:", err.message || err);
    process.exit(1);
  }
}

main();
