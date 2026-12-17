# Stackspots v5 security review — 2026-12-17

## Scope and setup

- **Target:** `v5/testnet-ai/contracts/*.clar` at commit `84223fd`. The four `published/` copies are byte-identical to it. `simnet-ai/contracts` differs only in addresses: `sim-pox-5` and the simnet `fastpool` stand in for `pox-5` and `fastpool-max500-signer-manager`.
- **Contracts:** `stackspots`, `crowd-fund`, `jackpot`, `sequential`, `stackspot-sponsor`, `stackspot-vrf`, `init-admin`, `stackspot-pre-init-logs`, and the two traits.
- **Language and runtime:** Clarity 7, epoch `latest`. PoCs ran in simnet with `@stacks/clarinet-sdk` **4.3.0**, epoch 4.1.
  - The repo pins `^3.9.0`, which resolves to 3.23.2. That version rejects `clarity_version = 7`, and the project's vitest worker also fails to start.
- **PoC script:** `v5/simnet-ai/poc/security-review-poc.mjs`. Run it from `v5/simnet-ai` as `node poc/security-review-poc.mjs <scenario>`.
- **Evidence limit:** simnet does not lock STX (`stx-account.locked` stays 0 after `stake`). Paths that depend on the lock are therefore reasoned from the code and marked as hypotheses. Earlier QA results on those paths are not evidence about chain behavior.

SHA-256 of the sources reviewed:

| File | SHA-256 |
|---|---|
| stackspots.clar | `f4fed6998f17e63c2645f889f53efa37635f9d23cd1516c91508a7a75fc62621` |
| crowd-fund.clar | `e2bdb11f33632f7c0eb7ac6227846ab68603d33dd5e2999eac8b7fdc3f382692` |
| jackpot.clar | `8e272e7743e806f8a06adaf1f155e3214343ec905f8d85427da7613e6536aa81` |
| sequential.clar | `f652d81079a3f025319be01c558369fef9dd6bd4778ee3f5638a45c829c6bfd3` |
| stackspot-sponsor.clar | `cfb3671adf23b1306178014332b9546c8d39cca0e6d5bda2de7a860cb9448107` |

## Summary

| ID | Severity | Status | Title |
|---|---|---|---|
| V5-01 | **Critical** | **fixed in working tree** (PoC, regression test, fuzzing) | Any pot can drain a platform sponsor's sBTC pool by calling `claim-pot-reward` repeatedly |
| V5-02 | **High** | confirmed (PoC) | Jackpot winner depends on the claimer's `tx-sender` and the previous block, so a participant can pick themselves |
| V5-03 | **High** | confirmed (PoC) | Anyone can `cancel-pot` once STX unlocks, which blocks `claim-pot-reward` and strands all sBTC yield |
| V5-04 | Medium | confirmed (PoC) | `stackspots` admin check uses `tx-sender`, so an admin who calls a malicious contract hands over admin rights |
| V5-05 | Medium | confirmed (PoC) | Anyone can cancel a freshly initialized pot before its first joiner |
| V5-06 | Medium | hypothesis | Sequential: a 1 uSTX donation makes every mid-lock `claim-pot-reward` revert |
| V5-07 | Low | confirmed (PoC) | Sponsor records reward cycles with the previous `num-cycles`; with more than 10 cycles, every claim panics |
| V5-08 | Low | confirmed (code) | Sponsor rule checks 1 and 2 read rule 0's `required` and `state` |
| V5-09 | Low | confirmed (code) | `register-pot` trusts the `contract` and `owner` fields in the payload, not the calling pot |
| V5-10 | Low | hypothesis | The locked branch of `cancel-pot` can never succeed on chain |
| V5-11 | Info | — | Assorted items (see the end) |

---

### V5-01: Any pot can drain a platform sponsor's sBTC pool with repeated `claim-pot-reward`
Severity: **Critical** (Likelihood High × Impact High) | Status: confirmed

**Root cause**
- `stackspot-sponsor.clar:117-168`: `claim-sponsor-reward` pays `min(total-score, sbtc-balance)` to the ticket-holding pot on every call. It never marks a ticket, cycle or pot as paid.
- `stackspot-sponsor.clar:170-194`: `sponsor-event` mints a ticket to any pot with an allowlisted code hash. The sponsor never consents to being attached.
- `crowd-fund.clar:620-708` (same in `jackpot` and `sequential`): `claim-pot-reward` can be called again after `pot-session-ended`.
  - The sponsor fold at line 628 runs before the guard at line 658, so the sBTC it pulls in makes `pot-yield > 0` and the guard passes.

**Preconditions**
- Public pot deploy is enabled (the default).
- The attacker deploys their own copy of `crowd-fund`. The code hash is unchanged, so the copy counts as allowlisted.
- The attacker initializes it with `address-to-fund = attacker` and `sponsors = [victim sponsor]`, then joins and starts it.
- After `reward-release`, the attacker calls `claim-pot-reward` over and over.
- To keep rule 0 (pot STX balance ≥ `required`) true after the principals are returned, the attacker sends the pot a few uSTX.

**PoC:** `sponsor-drain` (1-cycle pot, one participant; the sponsor uses the rules from the earlier QA run, rule 0 score 300).
- 5 repeated claims after the session ended: all `(ok true)`.
- Sponsor sBTC went from 184268 to 182768, a drain of 1500 (= 5 × 300).
- The attacker received 1485. The split is 1% platform; 5% owner, 2% starter, 2% claimer and 90% funding address, all four of which are the attacker.
- Each call drains another `total-score`. Many calls fit in one transaction through an attacker contract.

**Impact**
- A sponsor's whole sBTC reward pool, which is meant for every pot it sponsors, can be stolen by one attacker.
- Honest pots that hold the same sponsor's tickets get nothing.
- Even with no malicious pot, anyone can call claim repeatedly on an honest pot and earn 2% each time while moving the pool to that pot's winner.

**Fix**
- In the sponsor, record each ticket as claimed (or burn it) on its first successful claim, and pay each ticket's share at most once.
- Make sponsorship opt-in: the sponsor or an admin approves a pot before `sponsor-event` mints a ticket.
- In the pot, pull sponsors only on the first claim. Pass the stored sponsor list, not a list from the caller.
- Regression test: a second `claim-sponsor-reward` for the same ticket returns an error and moves no sBTC.

---

**Fix status (working tree, after `84223fd`):** implemented in both copies of `stackspot-sponsor.clar` (simnet-ai and testnet-ai).
- Each pot gets one ticket (`ticket-of-pot`; a second `sponsor-event` returns `err u1307`).
- A ticket's entitlement is fixed at its first claim (`ticket-entitlement`), and payouts are capped at what is still owed (`ticket-paid`).
- `mint` is now private, so tickets come only from `sponsor-event`.
- `claim-sponsor-reward` checks the caller, the allowlisted hash and the ticket owner before it pulls rewards.

Evidence:
- Regression test `tests/sponsor-drain-fix.test.ts`.
- Stateful fuzzing with `npm run fuzz` (see `simnet-ai/fuzz/README.md`). Against the pre-fix sponsor, the same campaign fails at step 23 (600 sats sent to a pot with a 300-sat score).
- The PoC `sponsor-drain` now reports drained 0.

Not addressed: sponsor consent to being attached (any allowlisted pot can still take one ticket and one entitlement), V5-07 and V5-08.

Deployment: the deployed sponsor cannot be patched. Deploy the fixed contract, allowlist it with `update-platform-sponsor-contract`, and de-list the old one.

---

### V5-02: Jackpot winner depends on the claimer's `tx-sender` and the previous block
Severity: **High** (Likelihood High × Impact Medium) | Status: confirmed

**Root cause**
- `stackspot-vrf.clar:7-26` derives the random value from `sha256(header-hash(stacks-block-height − 1) ‖ tx-sender)`.
- `jackpot.clar:348-360` uses that value at claim time. `jackpot.clar:673` stores the winner on every claim.
- Both inputs are known or chosen by whoever submits the claim.
- Because `get-winner` is public, a contract can evaluate the outcome inside the same transaction and abort if it doesn't like it.

**Preconditions:** the attacker is one of the participants and the pot is past `reward-release`.

**PoC:** `jackpot-grind` (5 participants, the attacker is `wallet_8`).
- The attacker's `sniper` contract checks `get-winner == tx-sender` and calls `claim-pot-reward` only on a match.
- The claim landed on the 6th try. The 5 reverted tries cost only fees.
- The stored winner is the attacker (`winner-id u4`), who received 7818 sats.
- The attacker can also make it certain within a single transaction: helper contracts act as different `tx-sender`s through `as-contract?`, so the attacker tries each until one wins.

**Impact:** the attacker wins about 90% of the pot's yield, which defeats the lottery. Every later claim re-draws the winner (line 673), so any sBTC that arrives later can be redirected the same way.

**Fix**
- Fix the seed so the claimer cannot influence it: use a block value (for example the VRF seed or header hash at a height recorded at `start-pot` plus a delay, such as the `cycle-end` height) that no participant controls once joining closes.
- Drop `tx-sender` from the seed.
- Store the winner once, on the first claim, and never re-draw it.
- Regression test: the same winner results whoever claims, and in any later block.

---

### V5-03: Anyone can `cancel-pot` once STX unlocks, which blocks `claim-pot-reward` and strands the yield
Severity: **High** (Likelihood High × Impact Medium) | Status: confirmed (the cancel path was simulated post-unlock, where simnet and chain agree)

**Root cause**
- `crowd-fund.clar:781-786` (same in `jackpot` and `sequential`): the "not locked" branch only requires `burn > first-user-joined + one cycle`.
  - After the PoX unlock height, `stx-account.locked` is 0, so this branch is open to anyone.
- `cancel-pot` returns the principals, sets `pot-cancelled`, and moves no sBTC.
- `claim-pot-reward` asserts `(not pot-cancelled)` (line 623). No other path moves sBTC out of the pot.
- For `crowd-fund` and `jackpot`, the claim window opens 432 blocks after unlock (`reward-release`), so in that gap **only** cancel is possible.

**PoC:** `cancel-after-unlock` (crowd-fund, 2 joiners, 1 cycle).
- At burn 4202 (`cycle-end` 4200, `reward-release` 4632), a claim from `wallet_6` (not a participant) fails with `(err u1402)`, then its `cancel-pot` succeeds.
- The settlement owed for cycle 1 (3399 sats) is still pushed to the pot, because `settle-staker-rewards` and `payout` are permissionless.
- After `reward-release`, the owner's `claim-pot-reward` fails with `(err u1404)`. The 3399 sats are stuck in the pot permanently.

**Impact**
- The winner, owner, starter and platform permanently lose all yield.
- Sponsor tickets can never be redeemed.
- Any griefer can do this, and in a jackpot any losing participant can as well.

**Fix**
- Once `locked` is true, do not allow `cancel-pot` to set a state that blocks claiming. Possible approaches:
  - Restrict `cancel-pot` to pots that never started (`(not (var-get locked))`).
  - For started pots, rely on `claim-pot-reward`, which already returns the principals.
  - If a rescue path is needed, have it distribute sBTC as well and leave claiming possible.
- Regression test: after `start-pot`, `cancel-pot` fails at every height, and `claim-pot-reward` succeeds after `reward-release`.

---

### V5-04: The `stackspots` admin check uses `tx-sender`
Severity: Medium (Likelihood Low × Impact High) | Status: confirmed

**Root cause:** `stackspots.clar:299-301` (`is-admin` reads `tx-sender`). It guards `add-update-admin-status`, `set-pot-contract-hash`, `update-platform-sponsor-contract`, `update-fee` and `update-public-pot-deploy-status`.

**PoC:** `admin-phish`.
- The attacker calling directly gets `(err u1101)`.
- When the admin calls the attacker's `bait.claim-airdrop`, it returns `(ok true)` and `is-admin` becomes `true` for the attacker.
- The attacker then allowlists its own contract as a platform sponsor: `(ok true)`.

**Impact:** whoever takes over admin can allowlist any pot or sponsor code hash and turn off public deploy. Users trust the registry's allowlist, so a malicious "approved" pot or sponsor can then take deposits.

**Fix:** check `contract-caller` (an admin principal calling directly) in `is-admin`. Regression test: the bait path returns `ERR_UNAUTHORIZED`.

---

### V5-05: Anyone can cancel a freshly initialized pot
Severity: Medium (Likelihood High × Impact Low) | Status: confirmed

**Root cause**
- `crowd-fund.clar:784` uses `(default-to u0 (var-get first-user-joined))`.
- With no joiner yet, the condition becomes `burn > 0 + one cycle`, which is always true on testnet and mainnet.

**PoC:** `cancel-fresh`. A non-participant's `cancel-pot` returns `(ok true)`, and the next `join-pot` fails with `(err u1404)`.

**Impact:** any pot can be killed right after `init-pot`. The owner loses the 0.1 STX mint fee and the deploy cost. Pot launches can be griefed systematically.

**Fix:** require `(is-some first-user-joined)` for the unlocked branch, or allow only `pot_admin` to cancel a pot that no one has joined.

---

### V5-06: Sequential — a 1 uSTX donation blocks mid-lock claims
Severity: Medium (Likelihood High × Impact Low) | Status: hypothesis (simnet cannot lock STX)

**Root cause**
- `sequential.clar:751` returns principals whenever `unlocked > 0`.
- During the lock, `unlocked` is 0 unless someone sends STX. A 1 uSTX donation sets it to 1.
- `total-participants-amounts` (line 734) then becomes 1, or 0 when there are sponsors.
- `dispatch-principals` or `dispatch-sponsor-principals` then tries to send the full recorded amounts, beyond the allowance and the unlocked balance, so the whole claim reverts.

**Impact:** no winner can be paid until the full unlock. Payouts are delayed by up to N cycles, at a cost of 1 uSTX to the griefer.

**Fix:** gate the principal return on `(is-eq (get locked (stx-account current-contract)) u0)`, plus the pot-started flag. Do not gate it on `unlocked > 0`.

Simnet also returns principals mid-stake (`unlocked` is never 0 there). The earlier sequential QA numbers are therefore not representative of chain behavior.

---

### V5-07: Sponsor records reward cycles using the previous `num-cycles`
Severity: Low | Status: confirmed

**Root cause**
- `stackspot-sponsor.clar:62` calls `record-reward-cycles`, which reads `num-cycles` (default 10), before line 88 sets the new value.
- With `cycles = 12`, entries 10 and 11 are never written.
- `get-reward-cycles` then hits `unwrap-panic` (line 304). It runs inside every `claim-sponsor-reward`, so every pot claim that lists this sponsor aborts at runtime.
- A repeat `sponsor-platform` also overwrites the cycle map from the current cycle, so cycles staked earlier are no longer pulled.

**PoC:** `sponsor-cycles12`. After `sponsor-platform` with 12 cycles, the `get-reward-cycles` call aborts at runtime.

**Fix:** set `num-cycles` before recording, or pass `cycles` to `record-reward-cycles`. Keep the cycles from each staking period and add to them rather than overwrite.

### V5-08: Sponsor rule checks 1 and 2 read rule 0
Severity: Low | Status: confirmed by code

**Root cause:** `stackspot-sponsor.clar:361` and `:363` use `(get-rule u0)` for `required` and `state`. Rule 2 also uses `<=`, while the read-only scorer `get-total-rule-scored` (line 434) uses `<`.

**Impact**
- Rule 1 compares the participant count against rule 0's STX threshold, so it is effectively never met.
- Rule 2 compares the lock height against the same number, so it is usually met.
- Rewards differ from what the UI shows.

**Fix:** use `u1` and `u2`, and use the same comparison in both places.

### V5-09: `register-pot` trusts payload fields
Severity: Low | Status: confirmed by code

**Root cause**
- `stackspots.clar:357-413` mints to `(get contract decoded)` and logs `owner` from the payload. It only checks that `contract-caller == contract-of contract`, and never checks that this caller has an allowlisted hash or equals the decoded `contract`.
- Any trait-conforming contract can therefore register another allowlisted pot that has not yet called `init-pot` (or mint duplicate NFTs to an already registered one), and emit `register-pot` events with any fields.
- `stackspot-pre-init-logs.log-pre-init` has no caller check at all.

**Impact:** indexers that trust these prints can be fed false data (owner, type, cycles, sponsors).

**Fix:** require `(is-eq contract-address contract-caller)`, check the caller's hash, and decode `owner` from `tx-sender`. Restrict `log-pre-init` to allowlisted hashes. Indexers should key events on the emitting contract.

### V5-10: The locked branch of `cancel-pot` cannot succeed on chain
Severity: Low | Status: hypothesis

**Root cause**
- `pox-5.unstake` only moves the unlock to the end of the current cycle.
- `cancel-pot` then transfers the principals in the same transaction while the STX is still locked, so the transfer fails and the whole cancel reverts.
- The window `lock + (prepare + cycle) × n` (`crowd-fund.clar:783`) also does not match the real unlock height `first + (cycle + 1 + n) × len`.

**Impact:** the emergency exit while locked does not work. Once the lock expires, V5-03 takes over.

### V5-11: Informational
- `stackspot-sponsor.initialized` is never set to `true`, so the sponsor can rewrite rules at any time through `sponsor-platform`.
- `verify-sponsorer-contract` uses `>` while `sponsor-platform` asserts `>=`. A deposit exactly equal to the minimum fails with `u1301`.
- `crowd-fund`/`jackpot` `init-pot` allow `cycle = 0` or `max-participants = 0`, which produce pots that can never start.
- `sequential` with more than 96 joiners exceeds `MAX_NUM_CYCLES`, so `start-pot` always fails.
- STX donated to a pot counts toward `is-pot-value-target-met` but is never returned. It stays in the pot.
- The claim log computes the starter and claimer rewards as `(* (/ y 100) 2)`, while the payout uses `(/ (* y 2) 100)`, so the logged amounts can differ from the amounts paid.
- `claim-one-platform-sponsor` `unwrap-panic`s when the caller passes an unregistered sponsor. This only affects the caller.
- `stackspot-vrf.get-random-uint-at-block` `print`s inside a read-only function.
- Earlier finding PS10 (panic with two sponsors) did **not** reproduce on the current sources: `two-sponsors both` returns `(ok true)`.

## Invariants supporting the findings

Rendezvous 1.2.0 checks, kept in the simnet contracts under `;; #[env(simnet)]` (details in `simnet-ai/fuzz/README.md`):

| Finding | Check | Result |
|---|---|---|
| V5-01 | `stackspot-sponsor` `invariant-paid-within-entitlement`, `invariant-ticket-paid-within-entitlement`, `invariant-one-ticket-per-pot`, `invariant-sbtc-backs-pulled-rewards`, plus a per-pot sBTC ledger in the campaign | Hold after every action (5 runs × 60 actions); the pre-fix sponsor fails |
| V5-02 | `stackspot-vrf` `test-random-uint-ignores-sender` | Fails (`err u9000`) |
| V5-03 | pots `invariant-started-pot-never-cancelled` | Fails (campaign, seed 4, step 3) |
| V5-05 | pots `invariant-unjoined-pot-never-cancelled` | Fails (`rv . crowd-fund invariant --seed=7`, and campaign step 4) |

The deployment-order bug found while setting this up is fixed in the working tree (A07). In the simnet plan, `init-admin` ran before `stackspot-sponsor` existed, so nothing was allowlisted at genesis. `init-admin` now calls `.stackspot-sponsor` so that Clarinet orders it after the sponsor.

## Clarity pass

| # | Check | Result |
|---|---|---|
| 1 | `tx-sender` authority | `stackspots.is-admin` → V5-04. Pot `init-pot` and sponsor `withdraw-principal`/`extend-sponsor-platform` use the deployer's `tx-sender` constant (same exposure, lower stakes). |
| 2 | `as-contract?` allowances | Scoped (`with-stx` exact, `with-ft` exact, `with-nft` one ticket, `with-staking`). The sponsor-event call uses an empty allowance set. No finding. |
| 3 | Trait arguments | The pot self-trait is compared to `current-contract`. Sponsor traits in `init-pot` are unchecked (sponsor-side hash check only). The `claim` sponsor list is checked through the ticket map. `register-pot` → V5-09. |
| 4 | Native transfers without owner check | None. `stackspots.transfer` and the sponsor `transfer` always fail. |
| 5 | Zero/self transfers | Rewards are guarded with `> u0`. Join and sponsor amounts are > 0. Cancel with a 0 sponsor amount is fine because the fold is empty. |
| 6 | `let` before guards | `start-pot` `record-reward-cycles` runs before its asserts, but the transaction reverts as a whole. `cancel-pot` `(- balance sponsor-amount)` can underflow while locked (V5-10). |
| 7 | fold/map over responses | `try!` on fold results is used correctly. `pull-pool-reward` uses `is-ok` and drops errors on purpose. |
| 8 | Rounding | Fee rounding is down, and the remainder goes to the winner. Sequential `/ unpaid-due` leaves dust in the pot. |
| 9 | Balances as liquidity | `stx-get-balance` is the unlocked balance (V5-06, V5-10). `is-pot-value-target-met` counts donations. |
| 10 | Clocks | The pool config mirrors PoX-5 unlock math correctly for `start`. The cancel window does not (V5-10). The VRF uses the current block (V5-02). |
| 11 | Prints | Off-chain consumers → V5-09. |
| 12 | PoX | One `stake` per pot (`ERR_ALREADY_STAKED` blocks reuse). Signer manager hard-coded. |
| 14 | Budget | A claim on a 96-cycle pot runs about 5 contract calls per cycle, plus 100 transfers. **Not measured.** Measure it against tenure limits before allowing more than about 12 cycles. |

## Reproduce

```bash
cd v5/simnet-ai
npm install @stacks/clarinet-sdk@4.3.0
for s in sponsor-drain jackpot-grind cancel-after-unlock cancel-fresh admin-phish sponsor-cycles12; do
  node poc/security-review-poc.mjs $s 2>&1 | grep RESULT
done
```
