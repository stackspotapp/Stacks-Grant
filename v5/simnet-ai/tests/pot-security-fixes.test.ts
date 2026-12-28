/**
 * Regression tests for the v5 pot findings V5-02, V5-04, V5-06, V5-08, V5-09, V5-12 to V5-15 and V5-19 to V5-23.
 * V5-18 (template hashes) is in template-hashes.test.ts.
 * Each test replays the attack or failure and asserts who ends up with the STX and sBTC.
 * Pots run with the STX lock model (tests/lock-model.ts), because simnet does not lock staked STX.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { Cl, ClarityType, cvToString, serializeCV, type ClarityValue } from "@stacks/transactions";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { activateStakingStack, ensureJoinWindow, fundAndStakeFastpoolThreshold, mintSbtcToPox } from "./activate-protocol";
import { deployLockModel, unlockStx, withStxLock } from "./lock-model";

type Kind = "jackpot" | "crowd-fund" | "sequential";
const KINDS: Kind[] = ["jackpot", "crowd-fund", "sequential"];
const STX = 1_000_000;
const STAKE = 100 * STX;
const CYCLE = 2_100;
const ERR = { unauthorized: 1101, notAllowlisted: 1110, invalidArgument: 1203, insufficientReward: 1303, winnerNotSet: 1305, cancelled: 1404, claimNotReached: 1402, tooEarly: 1408, notInitiated: 1410, sessionEnded: 1411, sponsorsMissing: 1414, sponsorNotAllowed: 1415 };

const accounts = simnet.getAccounts();
const wallet = (n: number) => accounts.get(`wallet_${n}`)!;
const deployer = accounts.get("deployer")!;
const [alice, owner, bob, carol, sponsorWallet, anyone, lp, attacker] = [1, 2, 3, 4, 5, 6, 7, 8].map(wallet);
const fund = accounts.get("faucet") ?? sponsorWallet;
const sponsorId = `${deployer}.stackspot-sponsor`;
const sponsorCv = Cl.contractPrincipal(deployer, "stackspot-sponsor");
const source = (name: string) => readFileSync(resolve(`contracts/${name}.clar`), "utf8");

const call = (contract: string, fn: string, args: ClarityValue[], sender: string) => simnet.callPublicFn(contract, fn, args, sender).result;
const read = (contract: string, fn: string, args: ClarityValue[] = [], sender = anyone) => simnet.callReadOnlyFn(contract, fn, args, sender).result;
const must = (result: ClarityValue, what: string) => {
  if (result.type !== ClarityType.ResponseOk) throw new Error(`${what}: ${cvToString(result)}`);
};
const toHeight = (height: number) => {
  if (simnet.burnBlockHeight < height) simnet.mineEmptyBurnBlocks(height - simnet.burnBlockHeight);
};
const stxOf = (who: string) => Number(simnet.getAssetsMap().get("STX")?.get(who) ?? 0n);
const sbtcOf = (who: string) => {
  for (const [asset, holders] of simnet.getAssetsMap()) {
    if (asset.includes("sbtc-token.sbtc-token") && !asset.includes("locked")) return Number(holders.get(who) ?? 0n);
  }
  return 0;
};
/** sBTC received since this call */
const sbtcMeter = (who: string[]) => {
  const before = who.map(sbtcOf);
  return () => who.map((address, i) => sbtcOf(address) - before[i]);
};
const giveSbtc = (to: string, sats: number) =>
  must(call("sbtc-token", "protocol-mint", [Cl.uint(sats), Cl.principal(to), Cl.bufferFromHex("01")], deployer), "mint sBTC");

/** Rewards arrive in PoX-5 and the latest distribution is computed */
const computeRewards = () => {
  mintSbtcToPox(deployer);
  must(call("sim-pox-5", "calculate-rewards", [Cl.list([])], deployer), "calculate-rewards");
};

class Pot {
  readonly id: string;
  readonly cv;
  participants: string[] = [];

  constructor(readonly kind: Kind, readonly name = "pot", readonly by = owner) {
    this.id = `${by}.${name}`;
    this.cv = Cl.contractPrincipal(by, name);
    simnet.deployContract(name, withStxLock(source(kind), deployer), { clarityVersion: 7 }, by);
    this.allow(true);
  }
  allow(enabled: boolean) {
    must(call("stackspots", "set-pot-contract-hash", [this.cv, Cl.bool(enabled)], deployer), "allowlist");
  }
  init({ size = 2, recipient = fund, sponsors = [] as ClarityValue[] } = {}) {
    const common = [Cl.uint(STAKE), Cl.uint(size), Cl.stringAscii(this.name)];
    const args = {
      jackpot: [Cl.uint(1), ...common, this.cv, Cl.list(sponsors)],
      "crowd-fund": [Cl.uint(1), ...common, Cl.principal(recipient), this.cv, Cl.list(sponsors)],
      sequential: [...common, this.cv, Cl.list(sponsors)],
    }[this.kind];
    return simnet.callPublicFn(this.id, "init-pot", args, this.by);
  }
  /** init, join with 100 STX each and start */
  run(participants: string[], options: { sponsors?: ClarityValue[] } = {}) {
    this.participants = participants;
    must(this.init({ size: participants.length, ...options }).result, "init-pot");
    participants.forEach((who) => must(call(this.id, "join-pot", [Cl.uint(STAKE)], who), "join-pot"));
    ensureJoinWindow(deployer, [], 40);
    must(call(this.id, "start-pot", [this.cv], this.by), "start-pot");
    expect(stxOf(this.id)).toBe(0); // the lock model holds the stake
    return this;
  }
  claim = (sender = anyone, sponsors: ClarityValue[] = []) => call(this.id, "claim-pot-reward", [this.cv, Cl.list(sponsors)], sender);
  returnPrincipals = (sender = anyone) => call(this.id, "return-principals", [], sender);
  donateStx = (ustx: number, from = attacker) => must(simnet.transferSTX(ustx, this.id, from).result, "donate STX");
  donateSbtc = (sats: number, from = attacker) =>
    must(call("sbtc-token", "transfer", [Cl.uint(sats), Cl.principal(from), Cl.principal(this.id), Cl.none()], from), "donate sBTC");
  get heights() {
    const config = (read(this.id, "get-pool-config") as any).value.value;
    return { unlock: Number(config["cycle-end"].value), release: Number(config["reward-release"].value) };
  }
  /** Reward cycles, one per Sequential winner */
  get cycles(): number[] {
    return (read(this.id, "get-reward-cycles") as any).value.map((cycle: any) => Number(cycle.value));
  }
  unlock() {
    toHeight(this.heights.unlock);
    must(unlockStx(deployer, this.id), "unlock");
  }
  /** Anyone can book a cycle's rewards for the pot in Fastpool without paying them out */
  settleOnly(cycle: number, sender = attacker) {
    call("fastpool", "claim-rewards", [Cl.list([]), Cl.uint(cycle)], sender);
    return call("fastpool", "settle-staker-rewards", [Cl.principal(this.id), Cl.uint(cycle), Cl.none()], sender);
  }
  ended = () => simnet.getDataVar(this.id, "pot-session-ended");
}

/** Funds the platform sponsor with these rules and enough sBTC to pay them */
function fundSponsor(rules: { required: number; score: number }[]) {
  const list = rules.map((rule, i) =>
    Cl.tuple({ label: Cl.stringAscii(`rule-${i}`), state: Cl.bool(true), required: Cl.uint(rule.required), score: Cl.uint(rule.score) }));
  must(call(sponsorId, "sponsor-platform", [Cl.uint(5000 * STX), Cl.uint(10), Cl.stringAscii("logo"), Cl.stringAscii("test"), Cl.list(list)], deployer), "sponsor-platform");
  giveSbtc(sponsorId, 100_000);
}
const sponsorPaid = () => Number((simnet.getDataVar(sponsorId, "total-paid") as any).value);
/** One-way: PoX-5 has no unpause */
const pauseRewards = () => must(call("sim-pox-5", "pause-rewards", [], "SP72DMR3MJKS7RVBY33JVV7EEJSQ1PYDVKDP10FX"), "pause");

beforeEach(() => {
  activateStakingStack(deployer, []);
  simnet.transferSTX(1_000_000 * STX, `${deployer}.fastpool`, lp);
  fundAndStakeFastpoolThreshold(deployer, lp);
  ensureJoinWindow(deployer, [], 40);
  deployLockModel(deployer);
  giveSbtc(attacker, 1_000);
});

describe("V5-12 principals can always be returned", () => {
  it("rejects a crowd-fund that pays itself", () => {
    const pot = new Pot("crowd-fund");
    expect(pot.init({ recipient: pot.id }).result).toBeErr(Cl.uint(ERR.invalidArgument));
    expect(pot.init({ recipient: fund }).result).toBeOk(Cl.bool(true));
  });

  it.each(KINDS)("%s: returns all STX after unlock while claims are blocked, and only once", (kind) => {
    const pot = new Pot(kind);
    must(pot.init().result, "init-pot");
    const before = [alice, bob, sponsorWallet].map(stxOf);
    must(call(pot.id, "join-pot-as-sponsor", [Cl.uint(50 * STX)], sponsorWallet), "join as sponsor");
    [alice, bob].forEach((who) => must(call(pot.id, "join-pot", [Cl.uint(STAKE)], who), "join-pot"));
    expect(pot.returnPrincipals()).toBeErr(Cl.uint(ERR.tooEarly)); // not started
    ensureJoinWindow(deployer, [], 40);
    must(call(pot.id, "start-pot", [pot.cv], owner), "start-pot");
    toHeight(pot.heights.unlock - 1);
    pot.donateStx(1);
    expect(pot.returnPrincipals()).toBeErr(Cl.uint(ERR.tooEarly)); // still locked

    pot.unlock();
    computeRewards();
    toHeight(pot.heights.release + 1);
    pot.allow(false);
    expect(pot.claim()).toBeErr(Cl.uint(ERR.notAllowlisted));
    expect(call(pot.id, "cancel-pot", [pot.cv], owner)).toBeErr(Cl.uint(ERR.tooEarly));
    expect(pot.returnPrincipals()).toBeOk(Cl.bool(true));
    expect([alice, bob, sponsorWallet].map(stxOf)).toEqual(before);
    expect(pot.returnPrincipals()).toBeErr(Cl.uint(ERR.sessionEnded));

    // The rewards are still paid once the pot is allowlisted again
    const received = sbtcMeter([alice, bob, fund]);
    pot.allow(true);
    expect(pot.claim()).toBeOk(Cl.bool(true));
    expect(received().reduce((a, b) => a + b)).toBeGreaterThan(1_000);
    expect(pot.ended()).toBeBool(true);
    expect([alice, bob, sponsorWallet].map(stxOf)).toEqual(before);
  });

  it.each(KINDS)("%s: a normal claim still returns STX and pays rewards", (kind) => {
    const before = [alice, bob].map(stxOf);
    const pot = new Pot(kind).run([alice, bob]);
    const received = sbtcMeter([alice, bob, fund]);
    for (const cycle of pot.cycles) {
      toHeight((cycle + 1) * CYCLE + 1);
      computeRewards();
    }
    pot.unlock();
    toHeight(pot.heights.release + 1);
    expect(pot.claim()).toBeOk(Cl.bool(true));
    expect([alice, bob].map(stxOf)).toEqual(before);
    expect(received().reduce((a, b) => a + b)).toBeGreaterThan(1_000);
    expect(pot.ended()).toBeBool(true);
    expect(sbtcOf(pot.id)).toBeLessThan(3); // rounding only
  });
});

describe("V5-13 Sequential winners get the full reward of their cycle", () => {
  it("an attacker who holds rewards back in Fastpool and claims with 1 sat gains nothing", () => {
    const players = [alice, bob, attacker];
    const pot = new Pot("sequential").run(players);
    const received = sbtcMeter(players);
    pot.cycles.forEach((cycle, i) => {
      toHeight((cycle + 1) * CYCLE + 1);
      computeRewards();
      if (i === 2) pot.unlock();
      else {
        expect(pot.settleOnly(cycle).type).toBe(ClarityType.ResponseOk);
        pot.donateSbtc(1);
      }
      expect(pot.claim(i === 2 ? anyone : attacker)).toBeOk(Cl.bool(true));
    });
    const [first, second, third] = received();
    expect(first).toBeGreaterThan(2_000);
    expect(Math.abs(first - second)).toBeLessThanOrEqual(2);
    // The attacker's own share, plus the 2% claimer fee of two claims
    expect(third - first).toBeLessThan(0.05 * first);
    expect(pot.ended()).toBeBool(true);
  });

  it("waits until PoX-5 has computed the second half of the cycle", () => {
    const pot = new Pot("sequential").run([alice, bob]);
    const received = sbtcMeter([alice, bob]);
    const [first, second] = pot.cycles;
    toHeight(first * CYCLE + CYCLE / 2 + 1);
    computeRewards(); // first half only
    toHeight((first + 1) * CYCLE + 1);
    expect(pot.claim()).toBeErr(Cl.uint(ERR.claimNotReached));
    computeRewards();
    expect(pot.claim()).toBeOk(Cl.bool(true));
    const [full] = received();

    toHeight(second * CYCLE + CYCLE / 2 + 1);
    computeRewards();
    toHeight((second + 1) * CYCLE + 1);
    computeRewards();
    pot.unlock();
    expect(pot.claim()).toBeOk(Cl.bool(true));
    expect(full).toBeGreaterThan(2_000);
    expect(Math.abs(received()[1] - full)).toBeLessThanOrEqual(2);
  });

  it("keeps the next winner's first half when someone pays it out early", () => {
    const pot = new Pot("sequential").run([alice, bob]);
    const received = sbtcMeter([alice, bob]);
    const [first, second] = pot.cycles;
    for (const height of [first * CYCLE + CYCLE / 2, (first + 1) * CYCLE, second * CYCLE + CYCLE / 2]) {
      toHeight(height + 1);
      computeRewards();
    }
    // Alice is due. The first half of Bob's cycle is pushed into the pot before she claims.
    must(pot.settleOnly(second, alice), "settle");
    must(call("fastpool", "payout", [Cl.principal(pot.id)], alice), "payout");
    const early = sbtcOf(pot.id);
    expect(early).toBeGreaterThan(1_000);
    expect(pot.claim()).toBeOk(Cl.bool(true));
    expect(Math.abs(sbtcOf(pot.id) - early)).toBeLessThanOrEqual(2);

    toHeight((second + 1) * CYCLE + 1);
    computeRewards();
    pot.unlock();
    expect(pot.claim()).toBeOk(Cl.bool(true));
    const [a, b] = received();
    expect(a).toBeGreaterThan(2_000);
    expect(Math.abs(a - b)).toBeLessThanOrEqual(3);
  });

  it("does not mark a winner as paid when PoX-5 refuses to pay the cycle", () => {
    const pot = new Pot("sequential").run([alice, bob]);
    const received = sbtcMeter([alice, bob]);
    toHeight((pot.cycles[0] + 1) * CYCLE + 1);
    computeRewards();
    pauseRewards();
    pot.donateSbtc(100);
    expect(pot.claim(attacker)).toBeErr(Cl.uint(ERR.insufficientReward));
    expect(received()).toEqual([0, 0]);
    expect(read(pot.id, "unpaid-due-count")).toBeUint(1);
    // PoX-5 has no way to unpause, so the STX must not depend on it
    pot.unlock();
    expect(pot.returnPrincipals()).toBeOk(Cl.bool(true));
  });

  it("still pays the other winners when one cycle cannot be settled", () => {
    const pot = new Pot("sequential").run([alice, bob]);
    const received = sbtcMeter([alice, bob]);
    const [first, second] = pot.cycles;
    toHeight((first + 1) * CYCLE + 1);
    computeRewards();
    must(call("fastpool", "claim-rewards", [Cl.list([]), Cl.uint(first)], anyone), "Fastpool collects the first cycle");
    toHeight((second + 1) * CYCLE + 1);
    computeRewards();
    pauseRewards();
    expect(read(pot.id, "unpaid-due-count")).toBeUint(2);
    expect(pot.claim()).toBeOk(Cl.bool(true));
    const [a, b] = received();
    expect(a).toBeGreaterThan(1_000);
    expect(b).toBe(0);
    expect(read(pot.id, "unpaid-due-count")).toBeUint(1);
  });
});

describe("V5-06 donated STX does not block Sequential claims", () => {
  it("while the treasury is locked", () => {
    const pot = new Pot("sequential").run([alice, bob]);
    const received = sbtcMeter([alice]);
    pot.donateStx(1);
    toHeight((pot.cycles[0] + 1) * CYCLE + 1);
    computeRewards();
    expect(pot.claim()).toBeOk(Cl.bool(true));
    expect(received()[0]).toBeGreaterThan(1_000);
  });

  it("after the principals were returned", () => {
    const before = [alice, bob].map(stxOf);
    const pot = new Pot("sequential").run([alice, bob]);
    const received = sbtcMeter([alice, bob]);
    toHeight((pot.cycles[0] + 1) * CYCLE + 1);
    computeRewards();
    pot.unlock();
    expect(pot.returnPrincipals()).toBeOk(Cl.bool(true));
    pot.donateStx(1);
    computeRewards();
    expect(pot.claim()).toBeOk(Cl.bool(true));
    expect(Math.min(...received())).toBeGreaterThan(1_000);
    expect(pot.ended()).toBeBool(true);
    expect([alice, bob].map(stxOf)).toEqual(before);
  });
});

describe("V5-02 the jackpot draw cannot be influenced", () => {
  const playersOf = () => [alice, bob, carol, attacker];

  it("has no winner before the draw block and the same winner for every caller and block after it", () => {
    const pot = new Pot("jackpot").run(playersOf());
    const { release } = pot.heights;
    toHeight(release - 1);
    expect(read(pot.id, "get-winner")).toBeErr(Cl.uint(ERR.winnerNotSet));
    toHeight(release + 1);
    const winners = new Set<string>();
    for (let i = 0; i < 5; i++) {
      for (const caller of [...playersOf(), anyone]) winners.add(cvToString(read(pot.id, "get-winner", [], caller)));
      simnet.mineEmptyBurnBlock();
    }
    expect(winners.size).toBe(1);

    // The winner follows from the draw block and the pot address alone
    simnet.deployContract("burn-info", "(define-read-only (hash-at (height uint)) (unwrap-panic (get-burn-block-info? header-hash height)))", { clarityVersion: 7 }, anyone);
    const hash = read(`${anyone}.burn-info`, "hash-at", [Cl.uint(release)]) as any;
    const seed = createHash("sha256").update(Buffer.from(hash.value, "hex")).update(Buffer.from(serializeCV(pot.cv).replace(/^0x/, ""), "hex")).digest();
    const index = Number(BigInt(`0x${Buffer.from(seed.subarray(16)).reverse().toString("hex")}`) % 4n);
    expect([...winners][0]).toContain(playersOf()[index]);

    computeRewards();
    pot.unlock();
    const received = sbtcMeter(playersOf());
    expect(pot.claim(anyone)).toBeOk(Cl.bool(true));
    expect(received().map((sats) => sats > 1_000)).toEqual(playersOf().map((_, i) => i === index));
  });

  it("gives different pots different winners in the same block", () => {
    const pots = Array.from({ length: 12 }, (_, i) => new Pot("jackpot", `draw-${i}`).run(playersOf()));
    toHeight(Math.max(...pots.map((pot) => pot.heights.release)) + 1);
    expect(new Set(pots.map((pot) => cvToString(read(pot.id, "get-winner")))).size).toBeGreaterThan(1);
  });
});

describe("V5-04 admin rights cannot be borrowed by another contract", () => {
  const isAdmin = (who: string) => read("stackspots", "is-admin", [], who);
  const bait = `(define-public (claim-airdrop) (contract-call? '${deployer}.stackspots add-update-admin-status '${attacker} true))`;

  it("rejects an admin call forwarded by a foreign contract", () => {
    simnet.deployContract("bait", bait, { clarityVersion: 7 }, attacker);
    expect(call(`${attacker}.bait`, "claim-airdrop", [], deployer)).toBeErr(Cl.uint(ERR.unauthorized));
    expect(isAdmin(attacker)).toBeBool(false);
  });

  it("still accepts the admin directly and through a contract the admin published", () => {
    expect(call("stackspots", "add-update-admin-status", [Cl.principal(alice), Cl.bool(true)], deployer).type).toBe(ClarityType.ResponseOk);
    expect(isAdmin(alice)).toBeBool(true);
    simnet.deployContract("setup", bait, { clarityVersion: 7 }, deployer);
    expect(call(`${deployer}.setup`, "claim-airdrop", [], deployer).type).toBe(ClarityType.ResponseOk);
    expect(call(`${deployer}.setup`, "claim-airdrop", [], bob)).toBeErr(Cl.uint(ERR.unauthorized));
  });
});

describe("V5-14 sponsor rewards cannot be skipped or lost", () => {
  it.each(["jackpot", "crowd-fund"] as Kind[])("%s: a claim must name the sponsor, also after the STX went back", (kind) => {
    fundSponsor([{ required: 2 * STAKE, score: 300 }]);
    const pot = new Pot(kind).run([alice, bob], { sponsors: [sponsorCv] });
    expect(read(pot.id, "get-platform-sponsors")).toEqual(Cl.list([sponsorCv]));
    pot.unlock();
    computeRewards();
    toHeight(pot.heights.release + 1);
    expect(pot.claim(attacker)).toBeErr(Cl.uint(ERR.sponsorsMissing));
    expect(pot.returnPrincipals(attacker)).toBeOk(Cl.bool(true));
    expect(pot.claim(anyone, [sponsorCv])).toBeOk(Cl.bool(true));
    expect(sponsorPaid()).toBe(300);
  });

  it("sequential: the sponsor pays a pot whose STX is still locked", () => {
    fundSponsor([{ required: 2 * STAKE, score: 300 }]);
    const pot = new Pot("sequential").run([alice, bob], { sponsors: [sponsorCv] });
    toHeight((pot.cycles[0] + 1) * CYCLE + 1);
    computeRewards();
    expect(pot.claim(attacker)).toBeErr(Cl.uint(ERR.sponsorsMissing));
    expect(pot.claim(anyone, [sponsorCv])).toBeOk(Cl.bool(true));
    expect(sponsorPaid()).toBe(300);
  });

  it.each(KINDS)("%s: one cycle later a broken sponsor cannot hold the rewards back", (kind) => {
    fundSponsor([{ required: 10, score: 300 }]);
    const pot = new Pot(kind).run([alice, bob], { sponsors: [sponsorCv] });
    pot.unlock();
    computeRewards();
    const lastDue = kind === "sequential" ? (pot.cycles[0] + 1) * CYCLE : pot.heights.release;
    const optionalFrom = lastDue + CYCLE + 50 + 1;
    if (simnet.burnBlockHeight < optionalFrom - 1) {
      toHeight(optionalFrom - 1);
      expect(pot.claim()).toBeErr(Cl.uint(ERR.sponsorsMissing));
    }
    toHeight(optionalFrom);
    expect(pot.claim()).toBeOk(Cl.bool(true));
  });

  it("collects sponsor rewards that someone settled in Fastpool without paying them out", () => {
    fundSponsor([{ required: 10, score: 300 }]);
    const pot = new Pot("jackpot").run([alice, bob], { sponsors: [sponsorCv] });
    pot.unlock();
    computeRewards();
    toHeight(pot.heights.release + 1);
    for (const cycle of pot.cycles) {
      call("fastpool", "claim-rewards", [Cl.list([]), Cl.uint(cycle)], attacker);
      must(call("fastpool", "settle-staker-rewards", [Cl.principal(sponsorId), Cl.uint(cycle), Cl.none()], attacker), "settle sponsor");
    }
    expect(pot.claim(anyone, [sponsorCv])).toBeOk(Cl.bool(true));
    expect(read("fastpool", "get-pending-payout", [Cl.principal(sponsorId)])).toBeUint(0);
    expect(Number((simnet.getDataVar(sponsorId, "total-pulled") as any).value)).toBeGreaterThan(0);
  });
});

describe("V5-08 each sponsor rule uses its own requirement", () => {
  it.each([
    ["2 of 2 participants", 2, 111],
    ["2 of 3 participants", 3, 101],
  ])("%s", (_label, participants, paid) => {
    fundSponsor([{ required: 2 * STAKE, score: 1 }, { required: participants, score: 10 }, { required: 1_000_000, score: 100 }]);
    const pot = new Pot("crowd-fund").run([alice, bob], { sponsors: [sponsorCv] });
    pot.unlock();
    computeRewards();
    toHeight(pot.heights.release + 1);
    expect(pot.claim(anyone, [sponsorCv])).toBeOk(Cl.bool(true));
    expect(sponsorPaid()).toBe(paid);
  });
});

describe("V5-19 a winner's rewards are kept when PoX-5 pauses the cycle", () => {
  /** The pot holds all rewards of the first cycle and half of the second; the rest is never paid */
  const pausedInSecondCycle = () => {
    const pot = new Pot("sequential").run([alice, bob]);
    const [first, second] = pot.cycles;
    const payout = () => {
      const received = sbtcMeter([pot.id]);
      must(call("fastpool", "payout", [Cl.principal(pot.id)], anyone), "payout");
      return received()[0];
    };
    toHeight((first + 1) * CYCLE + 1);
    computeRewards();
    must(pot.settleOnly(first, anyone), "settle the first cycle");
    const firstRewards = payout();
    toHeight(second * CYCLE + CYCLE / 2 + 1);
    computeRewards();
    call("fastpool", "claim-rewards", [Cl.list([]), Cl.uint(first)], anyone);
    must(pot.settleOnly(second, anyone), "settle half of the second cycle");
    const secondRewards = payout();
    toHeight((second + 1) * CYCLE + 1);
    computeRewards();
    pauseRewards();
    expect(read(pot.id, "unpaid-due-count")).toBeUint(2);
    return { pot, firstRewards, secondRewards };
  };
  const share = (rewards: number) => 0.9 * rewards; // after 10% fees

  it("pays each winner from their own cycle", () => {
    const { pot, firstRewards, secondRewards } = pausedInSecondCycle();
    const received = sbtcMeter([alice, bob]);
    expect(pot.claim()).toBeOk(Cl.bool(true));
    let [a, b] = received();
    expect(Math.abs(a - share(firstRewards))).toBeLessThan(6); // fees round down
    expect(b).toBe(0);
    expect(sbtcOf(pot.id)).toBeGreaterThanOrEqual(secondRewards);
    expect(read(pot.id, "unpaid-due-count")).toBeUint(1);

    expect(pot.claim()).toBeOk(Cl.bool(true));
    [a, b] = received();
    expect(secondRewards).toBeGreaterThan(500);
    expect(Math.abs(a - share(firstRewards))).toBeLessThan(6);
    expect(Math.abs(b - share(secondRewards))).toBeLessThan(6);
    expect(sbtcOf(pot.id)).toBeLessThan(3);
  });

  it("the session still ends, and all STX goes back", () => {
    const before = [alice, bob].map(stxOf);
    const { pot } = pausedInSecondCycle();
    pot.unlock();
    expect(pot.claim()).toBeOk(Cl.bool(true));
    expect([alice, bob].map(stxOf)).toEqual(before);
    expect(pot.ended()).toBeBool(false);
    expect(pot.claim()).toBeOk(Cl.bool(true));
    expect(pot.ended()).toBeBool(true);
  });
});

describe("V5-20 a Sequential pot is never larger than PoX-5 can lock", () => {
  it("accepts 96 players and rejects 97", () => {
    const lockable = (cycles: number) => read("sim-pox-5", "check-pox-lock-period", [Cl.uint(cycles)]);
    expect([96, 97].map(lockable)).toEqual([Cl.bool(true), Cl.bool(false)]);
    const pot = new Pot("sequential");
    expect(pot.init({ size: 97 }).result).toBeErr(Cl.uint(ERR.invalidArgument));
    expect(pot.init({ size: 96 }).result).toBeOk(Cl.bool(true));
  });
});

describe("V5-21 pots accept approved sponsor code only", () => {
  const unapproved = Cl.contractPrincipal(attacker, "unapproved");
  const deployUnapproved = () => simnet.deployContract("unapproved", `
    (use-trait pot '${deployer}.stackspot-pots-trait.stackspot-pots-trait)
    (define-public (sponsor-platform (a uint) (b uint) (c (string-ascii 256)) (d (string-ascii 256))
      (e (list 3 {label: (string-ascii 255), state: bool, required: uint, score: uint}))) (ok true))
    (define-public (sponsor-event (p <pot>)) (ok u1))
    (define-public (claim-sponsor-reward (p <pot>) (ticket uint)) (ok true))
    (define-read-only (get-total-rule-score) (if true (ok u100000000000) (err u1)))`, { clarityVersion: 7 }, attacker);
  const estimate = (pot: Pot) => (read(pot.id, "get-pot-details") as any).value.value["platform-estimated-yield"];

  it.each(KINDS)("%s: rejects other code, alone or next to an approved sponsor", (kind) => {
    deployUnapproved();
    fundSponsor([{ required: 10, score: 300 }]);
    const pot = new Pot(kind);
    expect(pot.init({ sponsors: [unapproved] }).result).toBeErr(Cl.uint(ERR.sponsorNotAllowed));
    expect(pot.init({ sponsors: [sponsorCv, unapproved] }).result).toBeErr(Cl.uint(ERR.sponsorNotAllowed));
    expect(estimate(pot)).toBeUint(0);
    expect(pot.init({ sponsors: [sponsorCv] }).result).toBeOk(Cl.bool(true));
    expect(estimate(pot)).toBeUint(300);
    expect(read(pot.id, "get-platform-sponsors")).toEqual(Cl.list([sponsorCv]));
  });

  it.each(KINDS)("%s: an approval that is removed later cannot hold STX or rewards back", (kind) => {
    fundSponsor([{ required: 10, score: 300 }]);
    const before = [alice, bob].map(stxOf);
    const pot = new Pot(kind).run([alice, bob], { sponsors: [sponsorCv] });
    const received = sbtcMeter([alice, bob, fund]);
    must(call("stackspots", "update-platform-sponsor-contract", [sponsorCv, Cl.bool(false)], deployer), "remove approval");
    pot.unlock();
    computeRewards();
    expect(pot.returnPrincipals()).toBeOk(Cl.bool(true));
    expect([alice, bob].map(stxOf)).toEqual(before);
    toHeight(pot.heights.release + CYCLE + 51);
    expect(pot.claim()).toBeOk(Cl.bool(true));
    expect(received().reduce((a, b) => a + b)).toBeGreaterThan(1_000);
  });
});

describe("V5-22 sponsor rewards that arrive after the last claim are paid out", () => {
  const SCORE = 200_000;

  it.each(KINDS)("%s", (kind) => {
    fundSponsor([{ required: 10, score: SCORE }]);
    const pot = new Pot(kind).run([alice, bob], { sponsors: [sponsorCv] });
    for (const cycle of pot.cycles) {
      toHeight((cycle + 1) * CYCLE + 1);
      computeRewards();
    }
    pot.unlock();
    toHeight(pot.heights.release + 1);
    expect(pot.claim(anyone, [sponsorCv])).toBeOk(Cl.bool(true));
    expect(pot.ended()).toBeBool(true);
    const paidBefore = sponsorPaid();
    expect(paidBefore).toBeLessThan(SCORE);

    const received = sbtcMeter([alice, bob, fund]);
    expect(pot.claim(anyone, [sponsorCv])).not.toBeOk(Cl.bool(true)); // nothing new to pay
    giveSbtc(sponsorId, SCORE);
    expect(pot.claim(anyone, [sponsorCv])).toBeOk(Cl.bool(true));
    expect(sponsorPaid()).toBe(SCORE);
    const late = received();
    expect(Math.abs(late.reduce((a, b) => a + b) - 0.9 * (SCORE - paidBefore))).toBeLessThan(10);
    if (kind === "sequential") expect(late[0]).toBe(late[1]); // every player won once
    expect(sbtcOf(pot.id)).toBeLessThan(3);
  });

  it("sequential: never takes fees from an amount too small to reach every winner", () => {
    const players = [alice, bob, carol];
    const pot = new Pot("sequential").run(players);
    for (const cycle of pot.cycles) {
      toHeight((cycle + 1) * CYCLE + 1);
      computeRewards();
    }
    pot.unlock();
    expect(pot.claim()).toBeOk(Cl.bool(true));
    expect(pot.ended()).toBeBool(true);
    const received = sbtcMeter(players);
    const left = sbtcOf(pot.id);
    expect(left).toBeLessThan(5);
    pot.donateSbtc(5 - left);
    expect(pot.claim(attacker)).toBeErr(Cl.uint(ERR.insufficientReward));
    pot.donateSbtc(1);
    expect(pot.claim()).toBeOk(Cl.bool(true));
    expect(Math.min(...received())).toBeGreaterThan(0);
  });
});

describe("V5-23 a pot that has not started can be cancelled without its approval", () => {
  it.each(KINDS)("%s: returns all STX after the approval was removed", (kind) => {
    const pot = new Pot(kind);
    must(pot.init().result, "init-pot");
    const before = [alice, sponsorWallet].map(stxOf);
    must(call(pot.id, "join-pot", [Cl.uint(STAKE)], alice), "join-pot");
    must(call(pot.id, "join-pot-as-sponsor", [Cl.uint(50 * STX)], sponsorWallet), "join as sponsor");
    pot.allow(false);
    const cancel = (sender = anyone) => call(pot.id, "cancel-pot", [pot.cv], sender);
    expect(cancel()).toBeErr(Cl.uint(ERR.tooEarly)); // the waiting time still applies

    simnet.mineEmptyBurnBlocks(CYCLE + 100);
    expect(cancel()).toBeOk(Cl.bool(true));
    expect([alice, sponsorWallet].map(stxOf)).toEqual(before);
    expect(stxOf(pot.id)).toBe(0);
    expect(simnet.getDataVar(pot.id, "pot-cancelled")).toBeBool(true);
    expect(call(pot.id, "join-pot", [Cl.uint(STAKE)], bob)).toBeErr(Cl.uint(ERR.cancelled));
  });

  it.each(KINDS)("%s: an approved pot still reports its cancellation to the registry", (kind) => {
    const pot = new Pot(kind);
    expect(call(pot.id, "cancel-pot", [pot.cv], owner)).toBeErr(Cl.uint(ERR.notInitiated)); // before init-pot
    must(pot.init().result, "init-pot");
    must(call(pot.id, "join-pot", [Cl.uint(STAKE)], alice), "join-pot");
    simnet.mineEmptyBurnBlocks(CYCLE + 100);
    const { result, events } = simnet.callPublicFn(pot.id, "cancel-pot", [pot.cv], anyone);
    expect(result).toBeOk(Cl.bool(true));
    const printedBy = events.filter((event) => event.event === "print_event").map((event) => (event.data as any).contract_identifier);
    expect(printedBy).toEqual([pot.id, `${deployer}.stackspots`]);
  });
});

describe("registry and crowd-fund transparency", () => {
  it("V5-09: a contract cannot register another contract as a pot", () => {
    const victim = new Pot("jackpot", "victim");
    const spoof = `(impl-trait '${deployer}.stackspot-pots-trait.stackspot-pots-trait)
      (use-trait pot '${deployer}.stackspot-pots-trait.stackspot-pots-trait)
      (define-read-only (get-pot-participants-list) (contract-call? '${victim.id} get-pot-participants-list))
      (define-read-only (get-sponsors-list) (contract-call? '${victim.id} get-sponsors-list))
      (define-read-only (get-pot-details) (contract-call? '${victim.id} get-pot-details))
      (define-public (spoof (self <pot>))
        (contract-call? '${deployer}.stackspots register-pot (unwrap-panic (to-consensus-buff? {
          event: "init-pot", owner: tx-sender, contract: '${victim.id}, cycles: u1, type: "jackpot", pot-reward-token: "sbtc",
          min-amount: u1, max-participants: u1, sponsors: (list (if true (ok {sponsor-contract: tx-sender, ticket-id: u0}) (err {sponsor-contract: tx-sender, ticket-id: u0})))})) self))`;
    simnet.deployContract("spoof", spoof, { clarityVersion: 7 }, attacker);
    expect(call(`${attacker}.spoof`, "spoof", [Cl.contractPrincipal(attacker, "spoof")], attacker)).toBeErr(Cl.uint(ERR.unauthorized));
    expect(read("stackspots", "get-token-id", [victim.cv])).toBeOk(Cl.none());
    expect(victim.init().result).toBeOk(Cl.bool(true));
  });

  it("V5-15: the crowd-fund recipient is readable and logged at init", () => {
    const pot = new Pot("crowd-fund");
    const { result, events } = pot.init({ recipient: fund });
    expect(result).toBeOk(Cl.bool(true));
    expect(read(pot.id, "get-funding-address")).toEqual(Cl.principal(fund));
    const logged = events.map((event) => (event.data as any).value).filter(Boolean).map((value) => cvToString(value));
    expect(logged.some((text) => text.includes("set-funding-address") && text.includes(fund))).toBe(true);
  });
});
