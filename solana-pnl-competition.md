# Solana PnL Speed Run — Mini Dev Weekend Competition

**Prize:** $1,500 + eternal bragging rights

---

## The Challenge

Build the **lowest latency algorithm** for computing SOL PnL at runtime — no indexing, RPC only.

---

## Background

The classic approach uses `getSignaturesForAddress` + `getTransaction`. The problem? `gSFA` only lets you traverse transactions from **recent → old**, one direction. That constraint puts a hard ceiling on how clever your algorithm can be.

Enter **`getTransactionsForAddress`** — a new Helius RPC method that lets you fetch transactions starting from any point: beginning, end, middle, or an arbitrary range. More importantly, you can **parallelize** these calls and hit latencies up to **10x lower** than the legacy approach.

Docs: https://www.helius.dev/docs/rpc/gettransactionsforaddress

---

## The Core Problem

> Given a wallet address, how do you search its transaction history as efficiently as possible when you have **no idea how sparse or dense** that history is?

Some wallets are busy (thousands of txns), some are sparse (handful of txns), some are periodic (bursty activity). Your algorithm needs to handle all of them well.

The winner is the one who figures out the best search strategy across that entire spectrum.

---

## Evaluation

Submissions will be benchmarked against a set of addresses across three profiles:

- **Busy** — high-frequency wallets
- **Sparse** — low-activity wallets
- **Periodic** — wallets with bursty, irregular activity

Winner is determined by **lowest average latency** across all test cases.

---

## Rules

- RPC only — no pre-indexing, no cached state
- Must compute SOL PnL correctly
- Any language is fine
- Submit as a **gist or code sample** via DM or reply to the tweet

---

## Timeline

**2 days** from announcement. After the deadline, all submissions get run head-to-head.

---

## How to Submit

Drop your gist or code sample as a **reply or DM** on the announcement tweet.

Good luck — may the lowest latency win.
