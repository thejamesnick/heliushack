# WHY — Language Strategy

## The Winning Condition
> Fastest correct answer wins.

Speed without correctness = disqualified.
Correctness without speed = loses.
We need both.

---

## The Three Languages

We implement the same algorithm in up to 3 languages, optimize each to its floor, submit the fastest.

| | Rust | Go | TypeScript |
|---|---|---|---|
| HTTP concurrency | ✅ tokio, best | ✅ goroutines, excellent | ✅ Promise.all, great |
| JSON parsing | ✅ fastest | ✅ fast | ⚠️ mid |
| Connection reuse | ✅ full control | ✅ full control | ⚠️ limited |
| Raw compute | ✅ fastest | ✅ fast | ⚠️ mid |
| Time to ship correctly | ❌ slowest | ⚠️ mid | ✅ fastest |
| Bug risk under pressure | ❌ high | ⚠️ mid | ✅ low |

---

## Why Not Just Rust

Rust wins on raw compute. But:
- The compute advantage is microseconds on a network-bound problem
- Fighting the borrow checker under time pressure = bugs = wrong PnL = disqualified
- We only go Rust if Go can't hit the physics floor

---

## Why Not Just TypeScript

TS is fast to write but:
- JSON parsing slower than Go
- Limited connection pool control vs Go's `net/http` Transport
- V8 overhead on high-frequency object allocation (parsing 1000s of txns)

---

## The Process

```
TypeScript → optimize to floor → still above floor? → Go
Go         → optimize to floor → still above floor? → Rust
Rust       → optimize to floor → submit
```

We only move to the next language when we've squeezed everything out of the current one.
Optimizations discovered in one language get backported to all others via ALGORITHM.md.

---

## The Bet

If TS hits the physics floor → submit TS.
If Go hits it first → submit Go.
If we need Rust → we go Rust.

The algorithm wins. The language is just the vehicle.

