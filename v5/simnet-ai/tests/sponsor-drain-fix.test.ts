/**
 * Regression for V5-01 (v5/security-review.md): a pot holding a platform-sponsor ticket
 * could call claim-pot-reward repeatedly and receive the sponsor's rule score every time.
 * Fixed in stackspot-sponsor: entitlement is fixed at the first claim and paid at most once.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { Cl, ClarityType, cvToString } from "@stacks/transactions";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  activateStakingStack,
  ensureJoinWindow,
  fundAndStakeFastpoolThreshold,
  mineUntilBurnHeight,
  potRewardRelease,
} from "./activate-protocol";

const STX = 1_000_000;
const SCORE = 300n;
const RULES = Cl.list([
  Cl.tuple({ label: Cl.stringAscii("rule-0"), state: Cl.bool(true), required: Cl.uint(10), score: Cl.uint(SCORE) }),
]);

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const attacker = accounts.get("wallet_8")!;
const lp = accounts.get("wallet_7")!;
const sponsor = `${deployer}.stackspot-sponsor`;
const sponsorCv = Cl.contractPrincipal(deployer, "stackspot-sponsor");
const crowdFundSrc = readFileSync(resolve("contracts/crowd-fund.clar"), "utf8");

function sbtc(who: string): bigint {
  for (const [k, m] of simnet.getAssetsMap()) if (k.includes("sbtc")) return m.get(who) ?? 0n;
  return 0n;
}
const ok = (r: { type: unknown }) => r.type === ClarityType.ResponseOk;

/** Attacker deploys its own crowd-fund copy that pays itself and attaches the sponsor. */
function attackerPot(name: string, sponsors = [sponsorCv]) {
  simnet.deployContract(name, crowdFundSrc, { clarityVersion: 7 }, attacker);
  const id = `${attacker}.${name}`;
  const init = simnet.callPublicFn(id, "init-pot", [
    Cl.uint(1), Cl.uint(100 * STX), Cl.uint(1), Cl.stringAscii(name), Cl.principal(attacker),
    Cl.contractPrincipal(attacker, name), Cl.list(sponsors),
  ], attacker);
  return { id, cv: Cl.contractPrincipal(attacker, name), init };
}

describe("V5-01 sponsor drain fix", () => {
  beforeEach(() => {
    activateStakingStack(deployer, []);
    simnet.transferSTX(1_000_000 * STX, `${deployer}.fastpool`, lp);
    fundAndStakeFastpoolThreshold(deployer, lp);
    ensureJoinWindow(deployer, [], 40);
    const funded = simnet.callPublicFn(sponsor, "sponsor-platform",
      [Cl.uint(5000 * STX), Cl.uint(10), Cl.stringAscii("logo"), Cl.stringAscii("regression"), RULES], deployer);
    expect(funded.result).toBeOk(Cl.bool(true));
  });

  it("pays a ticket its score once, however often the pot claims", () => {
    const pot = attackerPot("evil");
    expect(pot.init.result).toBeOk(Cl.bool(true));
    expect(simnet.callPublicFn(pot.id, "join-pot", [Cl.uint(100 * STX)], attacker).result).toBeOk(Cl.bool(true));
    ensureJoinWindow(deployer, [], 40);
    expect(simnet.callPublicFn(pot.id, "start-pot", [pot.cv], attacker).result).toBeOk(Cl.bool(true));
    mineUntilBurnHeight(deployer, potRewardRelease(pot.id, attacker) + 1, []);
    simnet.callPublicFn("sbtc-token", "protocol-mint",
      [Cl.uint(100_000), Cl.principal(sponsor), Cl.bufferFromHex("01")], deployer);

    const first = simnet.callPublicFn(pot.id, "claim-pot-reward", [pot.cv, Cl.list([sponsorCv])], attacker);
    expect(first.result).toBeOk(Cl.bool(true));
    const ticket = simnet.callReadOnlyFn(sponsor, "get-last-token-id", [], deployer).result;
    expect(cvToString(simnet.getMapEntry(sponsor, "ticket-paid", Cl.uint(1)))).toBe(`(some u${SCORE})`);
    expect(ticket).toBeOk(Cl.uint(1));

    // Keep rule-0 true after the principals were returned, then claim again and again
    simnet.transferSTX(10, pot.id, attacker);
    const sponsorBefore = sbtc(sponsor);
    for (let i = 0; i < 5; i++) {
      simnet.callPublicFn(pot.id, "claim-pot-reward", [pot.cv, Cl.list([sponsorCv])], attacker);
    }
    expect(sbtc(sponsor)).toBe(sponsorBefore);
    expect(simnet.getDataVar(sponsor, "total-paid")).toBeUint(SCORE);
    expect(simnet.callReadOnlyFn(sponsor, "invariant-paid-within-entitlement", [], deployer).result).toBeBool(true);
  });

  it("rejects a wallet calling claim-sponsor-reward directly", () => {
    const pot = attackerPot("evil2");
    expect(pot.init.result).toBeOk(Cl.bool(true));
    const direct = simnet.callPublicFn(sponsor, "claim-sponsor-reward", [pot.cv, Cl.uint(1)], attacker);
    expect(direct.result).toBeErr(Cl.uint(1304));
  });

  it("gives a pot at most one ticket per sponsor", () => {
    // Listing the same sponsor twice: the second sponsor-event returns err_duplicate_ticket
    // (u1307), the pot puts that err in its register payload, and stackspots.register-pot
    // rejects the payload (u1202), so init-pot fails and no ticket is kept.
    const twice = attackerPot("twice", [sponsorCv, sponsorCv]);
    expect(twice.init.result).toBeErr(Cl.uint(1202));
    expect(simnet.callReadOnlyFn(sponsor, "get-last-token-id", [], deployer).result).toBeOk(Cl.uint(0));
    const once = attackerPot("once");
    expect(once.init.result).toBeOk(Cl.bool(true));
    expect(simnet.callReadOnlyFn(sponsor, "get-last-token-id", [], deployer).result).toBeOk(Cl.uint(1));
  });
});
