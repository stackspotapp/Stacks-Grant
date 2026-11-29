# Simnet-ai vigorous vitest pass/fail (2026-11-29)

Condition A: `npx vitest run --reporter=verbose` (isolate:false, maxWorkers:1).

**76 passed / 4 failed / 80 tests.**

| status | file | case | duration |
| --- | --- | --- | --- |
| FAIL | `tests/qa-platform-audit.test.ts` | QA + Clarity auditor — platform battery > maps functions, roles, deployments, activation, pots, sponsors, joins, events, and lifecycle | 124ms |
| PASS | `tests/StacksPotAccelerationProposal.test.ts` | StacksPotAccelerationProposal — parameter model > matches the 5-month / 10-cycle program scope | 23ms |
| PASS | `tests/StacksPotAccelerationProposal.test.ts` | StacksPotAccelerationProposal — parameter model > matches the per-tier pot mix, entry, target, and boost | 22ms |
| PASS | `tests/StacksPotAccelerationProposal.test.ts` | StacksPotAccelerationProposal — parameter model > matches Total Stacked = (pot target + boost) × qty × 10 cycles | 21ms |
| PASS | `tests/StacksPotAccelerationProposal.test.ts` | StacksPotAccelerationProposal — parameter model > matches participant and join-tx accounting | 20ms |
| PASS | `tests/StacksPotAccelerationProposal.test.ts` | StacksPotAccelerationProposal — parameter model > matches lifecycle transaction accounting (deploy / activate / start / close) | 21ms |
| PASS | `tests/StacksPotAccelerationProposal.test.ts` | StacksPotAccelerationProposal — parameter model > keeps sponsorship capital reusable (one 500k allocation, not × 10) | 21ms |
| FAIL | `tests/StacksPotAccelerationProposal.test.ts` | StacksPotAccelerationProposal — 10-cycle campaign > deploys 23 pots at PoX cycle N, claims at cycle N+2, and returns the 500k allocation | 162ms |
| PASS | `tests/five-cycle-jackpot.test.ts` | five-cycle crowdfund lifecycle audit > boot: wallet_7 liquidity is not pot principal | 178ms |
| PASS | `tests/five-cycle-jackpot.test.ts` | five-cycle crowdfund lifecycle audit > Scenario 1 — no platform sponsor, claim at cycle end | 729ms |
| PASS | `tests/five-cycle-jackpot.test.ts` | five-cycle crowdfund lifecycle audit > Scenario 2 — no platform sponsor, cancel at cycle end | 623ms |
| PASS | `tests/five-cycle-jackpot.test.ts` | five-cycle crowdfund lifecycle audit > Scenario 3 — no platform sponsor, cancel before cycle end | 372ms |
| PASS | `tests/five-cycle-jackpot.test.ts` | five-cycle crowdfund lifecycle audit > Scenario 4 — with platform sponsor, cancel at cycle end | 603ms |
| PASS | `tests/five-cycle-jackpot.test.ts` | five-cycle crowdfund lifecycle audit > Scenario 5 — with platform sponsor, cancel before cycle end | 205ms |
| PASS | `tests/five-cycle-jackpot.test.ts` | five-cycle crowdfund lifecycle audit > Scenario 6 — with platform sponsor, claim at cycle end | 662ms |
| PASS | `tests/five-cycle-jackpot.test.ts` | five-cycle crowdfund lifecycle audit > additional cases > A init duplicate / unauthorized / zero-ish config | 182ms |
| PASS | `tests/five-cycle-jackpot.test.ts` | five-cycle crowdfund lifecycle audit > additional cases > B funding edges | 182ms |
| PASS | `tests/five-cycle-jackpot.test.ts` | five-cycle crowdfund lifecycle audit > additional cases > C start without init / claim before eligibility | 208ms |
| PASS | `tests/five-cycle-jackpot.test.ts` | five-cycle crowdfund lifecycle audit > additional cases > D cancel before start | 181ms |
| PASS | `tests/five-cycle-jackpot.test.ts` | five-cycle crowdfund lifecycle audit > additional cases > E pot-sponsor principal returned on claim | 654ms |
| PASS | `tests/five-cycle-lifecycle.test.ts` | five-cycle crowdfund lifecycle audit > boot: wallet_7 liquidity is not pot principal | 157ms |
| PASS | `tests/five-cycle-lifecycle.test.ts` | five-cycle crowdfund lifecycle audit > Scenario 1 — no platform sponsor, claim at cycle end | 695ms |
| PASS | `tests/five-cycle-lifecycle.test.ts` | five-cycle crowdfund lifecycle audit > Scenario 2 — no platform sponsor, cancel at cycle end | 624ms |
| PASS | `tests/five-cycle-lifecycle.test.ts` | five-cycle crowdfund lifecycle audit > Scenario 3 — no platform sponsor, cancel before cycle end | 375ms |
| PASS | `tests/five-cycle-lifecycle.test.ts` | five-cycle crowdfund lifecycle audit > Scenario 4 — with platform sponsor, cancel at cycle end | 625ms |
| PASS | `tests/five-cycle-lifecycle.test.ts` | five-cycle crowdfund lifecycle audit > Scenario 5 — with platform sponsor, cancel before cycle end | 200ms |
| PASS | `tests/five-cycle-lifecycle.test.ts` | five-cycle crowdfund lifecycle audit > Scenario 6 — with platform sponsor, claim at cycle end | 653ms |
| PASS | `tests/five-cycle-lifecycle.test.ts` | five-cycle crowdfund lifecycle audit > additional cases > A init duplicate / unauthorized / zero-ish config | 173ms |
| PASS | `tests/five-cycle-lifecycle.test.ts` | five-cycle crowdfund lifecycle audit > additional cases > B funding edges | 186ms |
| PASS | `tests/five-cycle-lifecycle.test.ts` | five-cycle crowdfund lifecycle audit > additional cases > C start without init / claim before eligibility | 208ms |
| PASS | `tests/five-cycle-lifecycle.test.ts` | five-cycle crowdfund lifecycle audit > additional cases > D cancel before start | 184ms |
| PASS | `tests/five-cycle-lifecycle.test.ts` | five-cycle crowdfund lifecycle audit > additional cases > E pot-sponsor principal returned on claim | 642ms |
| PASS | `tests/sequential-claim-audit.test.ts` | sequential pot five-address claim audit > boot: Fastpool is at or above the 50k STX signer threshold | 102ms |
| PASS | `tests/sequential-claim-audit.test.ts` | sequential pot five-address claim audit > exec 1 — join, start, then claim at end of cycles 1 through 5 | 735ms |
| PASS | `tests/sequential-claim-audit.test.ts` | sequential pot five-address claim audit > exec 2 — join, start, omit cycle 1, claim at end of 2 through 5 | 694ms |
| PASS | `tests/sequential-claim-audit.test.ts` | sequential pot five-address claim audit > exec 3 — join, start, omit cycles 1–2, claim at end of 3 through 5 | 638ms |
| PASS | `tests/sequential-claim-audit.test.ts` | sequential pot five-address claim audit > exec 4 — join, start, omit cycles 1–3, claim at end of 4 through 5 | 572ms |
| PASS | `tests/sequential-claim-audit.test.ts` | sequential pot five-address claim audit > exec 5 — join, start, omit cycles 1–4, claim at end of cycle 5 | 568ms |
| PASS | `tests/one-cycle-jackpot.test.ts` | one-cycle jackpot lifecycle audit > boot: wallet_7 liquidity is not pot principal | 158ms |
| PASS | `tests/one-cycle-jackpot.test.ts` | one-cycle jackpot lifecycle audit > Scenario 1 — no platform sponsor, claim at cycle end | 361ms |
| PASS | `tests/one-cycle-jackpot.test.ts` | one-cycle jackpot lifecycle audit > Scenario 2 — no platform sponsor, cancel at cycle end | 342ms |
| PASS | `tests/one-cycle-jackpot.test.ts` | one-cycle jackpot lifecycle audit > Scenario 3 — no platform sponsor, cancel before cycle end | 242ms |
| PASS | `tests/one-cycle-jackpot.test.ts` | one-cycle jackpot lifecycle audit > Scenario 4 — with platform sponsor, cancel at cycle end | 347ms |
| PASS | `tests/one-cycle-jackpot.test.ts` | one-cycle jackpot lifecycle audit > Scenario 5 — with platform sponsor, cancel before cycle end | 200ms |
| PASS | `tests/one-cycle-jackpot.test.ts` | one-cycle jackpot lifecycle audit > Scenario 6 — with platform sponsor, claim at cycle end | 350ms |
| PASS | `tests/one-cycle-jackpot.test.ts` | one-cycle jackpot lifecycle audit > Scenario G — genesis .jackpot claim at cycle end (relative VRF) | 276ms |
| PASS | `tests/one-cycle-jackpot.test.ts` | one-cycle jackpot lifecycle audit > additional cases > A init duplicate / unauthorized / zero-ish config | 169ms |
| PASS | `tests/one-cycle-jackpot.test.ts` | one-cycle jackpot lifecycle audit > additional cases > B funding edges | 184ms |
| PASS | `tests/one-cycle-jackpot.test.ts` | one-cycle jackpot lifecycle audit > additional cases > C start without init / claim before eligibility | 205ms |
| PASS | `tests/one-cycle-jackpot.test.ts` | one-cycle jackpot lifecycle audit > additional cases > D cancel before start | 178ms |
| PASS | `tests/one-cycle-jackpot.test.ts` | one-cycle jackpot lifecycle audit > additional cases > E pot-sponsor principal returned on claim | 344ms |
| PASS | `tests/one-cycle-lifecycle.test.ts` | one-cycle crowdfund lifecycle audit > boot: wallet_7 liquidity is not pot principal | 151ms |
| PASS | `tests/one-cycle-lifecycle.test.ts` | one-cycle crowdfund lifecycle audit > Scenario 1 — no platform sponsor, claim at cycle end | 355ms |
| PASS | `tests/one-cycle-lifecycle.test.ts` | one-cycle crowdfund lifecycle audit > Scenario 2 — no platform sponsor, cancel at cycle end | 338ms |
| PASS | `tests/one-cycle-lifecycle.test.ts` | one-cycle crowdfund lifecycle audit > Scenario 3 — no platform sponsor, cancel before cycle end | 250ms |
| PASS | `tests/one-cycle-lifecycle.test.ts` | one-cycle crowdfund lifecycle audit > Scenario 4 — with platform sponsor, cancel at cycle end | 353ms |
| PASS | `tests/one-cycle-lifecycle.test.ts` | one-cycle crowdfund lifecycle audit > Scenario 5 — with platform sponsor, cancel before cycle end | 198ms |
| PASS | `tests/one-cycle-lifecycle.test.ts` | one-cycle crowdfund lifecycle audit > Scenario 6 — with platform sponsor, claim at cycle end | 344ms |
| PASS | `tests/one-cycle-lifecycle.test.ts` | one-cycle crowdfund lifecycle audit > additional cases > A init duplicate / unauthorized / zero-ish config | 175ms |
| PASS | `tests/one-cycle-lifecycle.test.ts` | one-cycle crowdfund lifecycle audit > additional cases > B funding edges | 184ms |
| PASS | `tests/one-cycle-lifecycle.test.ts` | one-cycle crowdfund lifecycle audit > additional cases > C start without init / claim before eligibility | 202ms |
| PASS | `tests/one-cycle-lifecycle.test.ts` | one-cycle crowdfund lifecycle audit > additional cases > D cancel before start | 176ms |
| PASS | `tests/one-cycle-lifecycle.test.ts` | one-cycle crowdfund lifecycle audit > additional cases > E pot-sponsor principal returned on claim | 316ms |
| PASS | `tests/stackspot-e2e-pox-payout.test.ts` | StacksPot simnet e2e with Fastpool claim-rewards and payout before pot close > crystallizes PoX, pays Fastpool stakers at cycle end, then closes pots | 1875ms |
| PASS | `tests/stackspot-e2e-pox-claim.test.ts` | StacksPot simnet e2e with sim-pox-5 claim-rewards before pot close > crystallizes PoX signer rewards at cycle end, then closes pots | 1421ms |
| PASS | `tests/stackspot-e2e-integration.test.ts` | StacksPot simnet end-to-end integration > runs platform, three sponsors, and three pot lifecycles | 1307ms |
| PASS | `tests/ten-pot-jackpot.test.ts` | ten-pot jackpot mix (5x1-cycle, 4x5-cycle, 1x10-cycle) > boot: wallet_7 liquidity is not pot principal | 141ms |
| PASS | `tests/ten-pot-jackpot.test.ts` | ten-pot jackpot mix (5x1-cycle, 4x5-cycle, 1x10-cycle) > 10 pots: 5 claim at 1 cycle, 4 at 5 cycles, 1 at 10 cycles | 1570ms |
| PASS | `tests/platform-sponsor-two-pots-audit.test.ts` | platform sponsor two copies + three pots > two sponsors via sponsor-platform, three pots join/start/claim | 638ms |
| PASS | `tests/sequential-get-winner.test.ts` | sequential get-winner at each claim window > three joiners, get-winner at each of three claim windows | 425ms |
| PASS | `tests/sponsor-withdraw-extend.test.ts` | platform sponsor withdraw + extend > W locked withdraw / extend fail; unlocked withdraw + extend | 168ms |
| PASS | `tests/stackspots-sponsor.test.ts` | sponsor-platform stackspots log > rejects log-sponsor-platform from a non-sponsor caller | 23ms |
| FAIL | `tests/stackspots-sponsor.test.ts` | sponsor-platform stackspots log > prints a sponsor-platform event on stackspots | 93ms |
| FAIL | `tests/stackspots-sponsor.test.ts` | sponsor-platform stackspots log > binds sponsor tickets on pot init and logs them | 25ms |
| PASS | `tests/jackpot.test.ts` | example tests > ensures simnet is well initialised | 22ms |
| PASS | `tests/sequential.test.ts` | example tests > ensures simnet is well initialised | 24ms |
| PASS | `tests/stackspot-pots-trait.test.ts` | example tests > ensures simnet is well initialised | 23ms |
| PASS | `tests/stackspot-pre-init-logs.test.ts` | example tests > ensures simnet is well initialised | 23ms |
| PASS | `tests/stackspot-sponsor-trait.test.ts` | example tests > ensures simnet is well initialised | 23ms |
| PASS | `tests/stackspots-sponsor-rules.test.ts` | example tests > ensures simnet is well initialised | 23ms |
