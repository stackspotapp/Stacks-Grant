# Simnet-ai vigorous test run — 2026-11-29

Clarinet 3.x / Clarity 6 / `vitest-environment-clarinet` (`isolate: false`, `maxWorkers: 1`).
Working tree: `simnet-ai/` (PoX-5 Fastpool stack). No testnet broadcast.

Related historical issues: #2 (crowd-fund one-cycle), #3 (jackpot QA), #4 (sequential QA), #5 (two-copy + three-pot).

## Conditions executed

| ID | Condition | Command | Result |
| --- | --- | --- | --- |
| A | Full suite, verbose | `npx vitest run --reporter=verbose` | **76 pass / 4 fail** (80 tests, 21 files, 47.54s) |
| B | Full suite + coverage + costs | `npx vitest run -- --coverage --costs` | Same **76 / 4**. Wrote `lcov.info` (empty line totals — clarinet coverage collector) and `costs-reports.json` (13716 entries) |
| C | Three e2e crystallization modes (same file set, different Fastpool/PoX timing) | part of A/B | All three **vitest PASS**; in-harness summaries **Sequential PARTIAL 2/3** |
| D | Compile / checker | `clarinet check` | Contracts compile. **305** `check_checker` / style warnings (unchecked admin inputs, `log-pre-init` could be read-only) |

Pass/fail matrix: `reports/simnet-vigorous-pass-fail.md`.
Raw logs: `reports/simnet-vigorous-vitest.txt`, `reports/simnet-vigorous-vitest-coverage.txt`.

## Condition C — e2e crystallization (same 3 sponsors, 4 cycles, rules 1–2)

Vitest does **not** fail the case when individual txs fail; the JSON `summary` is the source of truth.

| Mode | File | Sponsors | Jackpot | Sequential | Crowdfund | Sponsor sBTC (s1/s2/s3) | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mine + `calculate-rewards` every 1050 | `stackspot-e2e-integration` | 3/3 | SUCCESS | PARTIAL 2/3 | SUCCESS | 83419 / 83419 / 0 | Sequential claim 3 `err u1402`; `calculate-rewards` @ burn 8833 `err u30`. Fastpool holds 16.8M sats; sim-pox-5 73.0M. Jackpot claim moves 83719 sats off Fastpool; sponsor1 then sends **300** sats (rule-0 score via `get-rule u0`). |
| Fastpool `claim-rewards` before each sequential close | `stackspot-e2e-pox-claim` | 3/3 | SUCCESS | PARTIAL 2/3 | SUCCESS | 83419 / 83419 / 0 | Same sequential u1402 + u30. Extra: `sim-pox-5 claim-rewards` cycle 0 `err u32`. PoX→Fastpool ~17M sats per cycle. Pots still empty of sBTC until jackpot `pull-pool-reward`. |
| Claim + `settle-staker-rewards` + `payout` before close | `stackspot-e2e-pox-payout` | 3/3 | SUCCESS | PARTIAL 2/3 | SUCCESS | 250474 / 250774 / 0 | Sequential still 2/3. **sBTC does land on pots before claim** (jackpot/crowdfund −8363 sats each at close; sequential leftover 5023; funding 7528). Duplicate settle after pot already pulled: `err u1001` then payout `err u1016` (no pending). |

Artifacts: `reports/stackspot-e2e-*.json/md/csv/txt`.

### Sequential claim 3 (`err u1402` = `err_pot_claim_not_reached`)

All three e2e modes: claims 1 and 2 succeed (STX returned to joiners/sponsors). Claim 3 fails at the recorded window; retry after mining to sequential STX unlock still `u1402`. The follow-on `calculate-rewards` at burn **8833** is `err u30` (PoX cycle accounting, not a pot function). This is a **clock / reward-release** miss for the last sequential window, not a missing `pull-pool-reward` fold.

### Sponsor sBTC

Sponsors **do** receive Fastpool staker yield when `pull-pool-reward` runs inside a successful pot claim (s1/s2). Transfer **to the pot** is capped by validated rule score (`check-rule-1` / `check-rule-2` still read `get-rule u0`, so the typical send is **300 sats** even when yield is tens of thousands). Sponsor 3 never stakes (still 5e9 STX, 0 sBTC) — unused copy in this scenario.

## Other suites (Condition A/B) — outcomes

All of these **passed vitest** (findings below are recorded in `*-run.json`, including expected negative-path errors).

| Suite | Vitest | Recorded outcomes |
| --- | --- | --- |
| one-cycle / five-cycle **crowd-fund** lifecycle | 12+12 pass | S1 claim **`err u1303`** (`err_insufficient_reward` — pot-yield 0 when Fastpool has not crystallized for that short path). Negative paths as designed: `u1404` cancel-twice, `u1408` early cancel, `u1102` unauth init, `u1409` duplicate init, `u1301` zero/below-min, `u1201`/`u1202` dup join/sponsor, `u1001` start uninitialized, `u1402` claim-before-release. S6 `claim` with a **non-empty platform-sponsor list** hits a WASM runtime (trait/list) error; `claim` with `none` / empty list **ok**. Case E claim ok, sponsor STX delta 1e9. |
| one-cycle / five-cycle **jackpot** | 13+12 pass | Same S1 `u1303` on one-cycle (no yield). Five-cycle jackpot S1: winner VRF stable; sBTC does move to starter/claimer/winner when yield exists. Genesis jackpot (G) `claim=err u1303` with `get-winner=ok`. Same S6 list runtime. |
| ten-pot jackpot mix | 2 pass | 10/10 VRF winners stable. 1-cycle pots: **0 sBTC** (same insufficient-yield pattern). 5-cycle pots: sBTC to starter/claimer/winner (e.g. jp5c1 winner +30478 sats). |
| sequential-claim-audit (5 execs, omit-prefix) | 6 pass | Odd rounds often **`err u1402`** when `actualPox` is 4 or 6 vs target 3/5 — clock alignment. Even successful claims pull sBTC to joiners (e.g. E1 r2 w1=76122). Fastpool threshold 1e12 µSTX held. |
| sequential-get-winner | 1 pass | Three windows recorded; claims ok in that harness. |
| platform-sponsor two copies + three pots | 1 pass | `findings: []`. sponsor-platform with 5 args ok. |
| sponsor-withdraw-extend | 1 pass | `sponsor-platform` ok. Contract `is-locked=false` immediately after stake (`stx-account.locked` 0 on the sponsor contract because stake is from **tx-sender**, not `as-contract`). Full withdraw ok; unauth `u1304`; empty `u3`/`u1301`. |
| example/smoke files | 6 pass | simnet initialized. |
| AccelerationProposal parameter model | 6 pass | 5-month / 10-cycle numbers match. |
| AccelerationProposal 10-cycle campaign | **FAIL** | Deploy `c01a00`: **use of undeclared trait `<stackspot-pots-trait>`** (source rewrite still uses relative `use-trait`). |
| QA platform battery | **FAIL** | `jackpot::get-pot-is-init` **does not exist** (read-only was removed; details live on `get-pot-details`). QA wrap-up not regenerated. |
| stackspots-sponsor log | **2 FAIL** | `sponsor-platform` called with **3 args**; contract requires **5** (`amount`, `cycles`, `logo-url`, `description`, `rule-list`) → `IncorrectArgumentCount(5, 3)`. Ticket deploy: undeclared `<stackspot-pots-trait>`. Non-sponsor `log-sponsor-platform` still correctly `err u1110`. |

## Contract vs harness (do not treat as new public APIs)

- `pull-pool-reward` (jackpot / sequential / crowd-fund / stackspot-sponsor): `get-earned` gate → `fastpool.claim-rewards` → `settle-staker-rewards` → `try! payout`. Fold init `{success, reward, fee}`. Proven in sequential-claim-audit and e2e jackpot/crowdfund closes when yield > 0.
- `check-rule-1` / `check-rule-2` still `get-rule u0` (known, not changed this run).
- `get-pot-is-init` is **absent** on current pots; QA still calls it.
- Dynamic pot deploys must `use-trait` the **absolute** `'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-pots-trait...` (working in e2e / lifecycle qualify helpers; stale in acceleration + jp-ticket tests).
- Expected negative codes (I03/I07/I08/I10 class): unauth, duplicate init, early cancel, claim-before-release — still enforced.

## sBTC location (why pots look empty)

Minting into sim-pox-5 does not credit stakers. `calculate-rewards` then Fastpool `claim-rewards` moves signer yield **PoX → Fastpool**. Pot `payout` only runs if `get-earned-staker-rewards` > 0. LP 1M STX dwarfs pot stacks, so most sats stay on Fastpool until a pot claim that actually `pull-pool-reward`s. Mode C (external settle+payout) is the only e2e path that parks sats on jackpot/crowdfund **before** `claim-pot-reward`.

## Files updated this run

- `simnet-ai/reports/simnet-vigorous-vitest.txt`
- `simnet-ai/reports/simnet-vigorous-vitest-coverage.txt`
- `simnet-ai/reports/simnet-vigorous-pass-fail.md`
- `simnet-ai/reports/simnet-vigorous-findings.md` (this file)
- Regenerated by tests: `stackspot-e2e-*`, `*-audit-run.json`, `costs-reports.json`, `lcov.info`

## Suggested follow-ups (tests only unless product asks for contract edits)

1. Align `stackspots-sponsor.test.ts` `sponsor-platform` with the 5-arg ABI; fix trait qualification on dynamic deploys (acceleration + jp-ticket).
2. Point QA at `get-pot-details` instead of `get-pot-is-init`.
3. Sequential last-window clock: mine past `reward-release` / `err u1402` before claim 3 (e2e) and odd rounds in sequential-claim-audit.
4. S1 lifecycle `u1303`: either crystallize yield (`calculate-rewards` + Fastpool) or accept as the no-yield path in the assertion.
5. Rule-1/2 `get-rule u0` if product wants scores 300/200 instead of rule-0’s 300-sats cap.
