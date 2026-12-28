# Fuzzing (Rendezvous 1.2.0)

The invariants and properties below come from `v5/security-review.md`. They live inside the contracts under `;; #[env(simnet)]`, so Clarinet strips them from deployment plans.

Toolchain:
- `@stacks/clarinet-sdk` 4.3.0 and `@stacks/rendezvous` 1.2.0, which support Clarity 7.
- `fast-check` 4.10.3, pinned exactly because seeds depend on its version.
- Clarinet manifest epoch `4.1`. With epoch `latest`, Clarinet 4.2 refuses Clarity 7.

## Must hold (V5-01 fix): `npm run fuzz`

`fuzz/stateful-campaign.mjs` does this on every run:
1. Activates PoX-5 and the signer manager.
2. Funds the genesis `stackspot-sponsor`.
3. Creates four pots:
   - an honest jackpot holding a sponsor ticket;
   - an attacker's crowd-fund copy that pays itself and holds a ticket;
   - a started pot nobody has claimed;
   - a pot nobody has joined.
4. Mines past `reward-release`.
5. Runs random claims, donations, sponsor top-ups, mining, direct sponsor claims and cancels, checking every check below after every action.

| Check | Where |
|---|---|
| `invariant-paid-within-entitlement`: total paid ≤ total entitled | stackspot-sponsor |
| `invariant-ticket-paid-within-entitlement`: per ticket, paid ≤ entitlement | stackspot-sponsor |
| `invariant-one-ticket-per-pot`: every ticket was issued through `sponsor-event` | stackspot-sponsor |
| `invariant-sbtc-backs-pulled-rewards`: sBTC balance + paid ≥ pulled | stackspot-sponsor |
| Ledger from `ft_transfer_event`s: sBTC sent to each pot ≤ its rule score | campaign (does not rely on contract counters) |
| A wallet calling `claim-sponsor-reward` never succeeds | campaign |

Defaults: `--seed=4 --runs=5 --actions=60`, about 10 seconds. A run is reported as unchecked, and fails, if fewer than 2 claims with a sponsor ticket succeed.

Contrast: running the same campaign with the pre-fix `stackspot-sponsor.clar` (`git show 84223fd:v5/simnet-ai/contracts/stackspot-sponsor.clar`) fails at step 23. The sponsor sent 600 sats to the honest pot, more than its 300-sat score.

## Properties for V5-02, V5-03 and V5-05: `npm run fuzz:findings`

These failed before the fixes and must pass now; the table shows the old failures.

| Finding | Check | How it failed before the fix |
|---|---|---|
| V5-02 | `stackspot-vrf` `test-random-uint-ignores-sender` | The random value differs between the caller and the contract as `tx-sender` (`err u9000`) |
| V5-03 | pots: `invariant-started-pot-never-cancelled` | Campaign `--strict`, seed 4: a started pot is cancelled at step 3 |
| V5-05 | pots: `invariant-unjoined-pot-never-cancelled` | `rv . crowd-fund invariant --seed=7`: `init-pot`, then a non-participant's `cancel-pot` returns `(ok true)` |

`.rendezvous-regressions/` holds the saved counterexamples (crowd-fund, sequential, stackspot-vrf). `rv ... --regr` replays them.

## Limits

- `npm run fuzz:rv` (the CLI alone on `stackspot-sponsor`) is inconclusive. Without PoX activation no sponsor call succeeds, and only a pot contract can claim, so the invariants hold trivially there. The stateful campaign is the real check.
- Simnet does not lock STX, so lock-dependent paths (V5-06, V5-10) are not covered.
