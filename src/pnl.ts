import { TransactionData } from './types';

// Compute SOL PnL for a specific wallet address from a given transaction
export function computeTransactionSolPnl(walletAddress: string, txData: TransactionData): number {
  // If transaction failed, PnL is usually 0 (fees are still deducted, we account for fees as well)
  // Or we just compute balance change directly if meta.preBalances and meta.postBalances are available.

  if (!txData.meta || !txData.transaction) {
    return 0; // Without full details we cannot compute PnL
  }

  const meta = txData.meta;
  const transaction = txData.transaction;

  // Extract account keys
  let accountKeys: string[] = [];
  if (transaction.message && transaction.message.accountKeys) {
    accountKeys = transaction.message.accountKeys.map((key: any) => {
      return typeof key === 'string' ? key : key.pubkey;
    });
  }

  // Handle Address Lookup Tables if present
  // To keep things perfectly accurate, Helius actually resolves `accountKeys` in `jsonParsed` or provides `loadedAddresses`.
  // If `jsonParsed` encoding is used, `accountKeys` is already full.
  // Let's check for loadedAddresses
  if (meta.loadedAddresses) {
    if (meta.loadedAddresses.writable) {
      accountKeys.push(...meta.loadedAddresses.writable);
    }
    if (meta.loadedAddresses.readonly) {
      accountKeys.push(...meta.loadedAddresses.readonly);
    }
  }

  const walletIndex = accountKeys.findIndex((key: string) => key === walletAddress);

  if (walletIndex === -1) {
    return 0; // Wallet not involved in SOL transfers/fees in this tx
  }

  const preBalance = meta.preBalances[walletIndex];
  const postBalance = meta.postBalances[walletIndex];

  // lamports to SOL
  return (postBalance - preBalance) / 1e9;
}
