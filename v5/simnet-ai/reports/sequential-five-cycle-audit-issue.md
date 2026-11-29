# Sequential claim windows c3/c4/c5 (cycle-1 deploy, clock through 6)

**Date:** 2026-11-29  
**Pot source:** `simnet-ai/contracts/sequential.clar` (updated copies + genesis)  
**Test:** `simnet-ai/tests/sequential-five-cycle-audit.test.ts` — **10/10 passed**  
**Follow-up to:** #7

## Contract

- `record-reward-cycles-helper`: index 0 uses **+2**, later indexes **+1**. Start at PoX cycle 1 → recorded **c3, c4, c5**.
- `claim-pot-reward`: `total-participants-amounts` uses `>=` guard so locked STX no longer ArithmeticUnderflow.

Claim window (unchanged): cycle N is due when `current-pox > N` → c3 at pox 4, c4 at 5, c5 at 6.

## Partial-claim scenarios (3 joiners, 1 pot sponsor, updated copy)

| Scenario | Claim | Recorded | Clock | Results |
| --- | --- | --- | ---: | --- |
| **C1** | c3, c4, c5 | 3,4,5 | 6 | c3 **ok** (pox 4), c4 **ok** (pox 5), c5 **`err u1303`** (pox 6, yield already paid) |
| **C2** | c4, c5 | 3,4,5 | 6 | c3 skipped, c4 **ok** (catch-up due=2), c5 **`u1303`** |
| **C3** | c5 | 3,4,5 | 6 | c3–c4 skipped, c5 **ok** (due=3, first pull has yield) |

## Other scenarios on the same updated pot

| ID | Setup | c3 / c4 / c5 |
| --- | --- | --- |
| S2 | genesis platform sponsor | ok / ok / **ok** (sponsor sBTC funds last window) |
| S3 | two platform-sponsor copies | ok / ok / **ok** |
| S5 | claim after deploy/init/join/start | pre-start `u1402`; after start ok |
| S6 | genesis `.sequential` (same file) | 3,4,5 recorded; ok / ok / `u1303` |
| S7 | edges | `u1102`/`u1409`/`u1303`/`u1405`/`u1401`; c3 ok; twice `u1402` |
| S8 | two copies, shared clock | A: ok/ok/`u1303`; B (2 platform sponsors): ok/ok/**ok**. Both recorded `(list u3 u4 u5)` |

c5 `u1303` after earlier successful claims is `err_insufficient_reward`: pot sBTC already dispatched and STX still locked (`stx-get-balance` 0). First claim at a window (C3, or S2/S3/S8b with platform-sponsor sBTC) succeeds.

## `get-pot-details` after every claim

`pot-value` is unlocked STX if `stx-get-balance > 0`, else locked STX. `pot-reward-amount` is sBTC sitting on the pot.

After a successful reward-window claim, **pot-value is 0** and **pot-reward-amount is 0**: STX principal was returned on the first successful claim (still `pot-locked=true` because the PoX lock flag is not cleared), and sBTC yield was paid out. `pot-sponsor-amount` stays at the recorded sponsor principal (1e9 or 2e9). C3’s catch-up claim also zeros `pot-sponsor-amount` in the read (sponsor map settled).

S5 (pre-start, still unlocked) is the only place `pot-value` is non-zero: 1e8 after one join, 1.3e9 after three joins + pot sponsor, then 0 immediately after start (STX locked).

Artifacts: `reports/sequential-five-cycle-audit.md`, `-run.json`, `-log.csv`, `-vitest.txt`.
