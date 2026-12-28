/**
 * Sequential-only audit on the current contracts/sequential.clar source.
 * Deploy / start at PoX cycle 1 → the stake, and the recorded reward cycles, are c2, c3, c4.
 * Claim window for cycle N: current-pox > N, then +3-day burn (REWARD_RELEASE_OFFSET=432)
 * before claim. The last window lands in cycle 5, when the STX is unlocked too.
 * Partial claims: (c2,c3,c4) / (c3,c4) / (c4). Also platform/pot-sponsor and edge cases.
 * Every claim is checked: result, who was paid, the 90% winner share and the returned STX.
 * Writes reports/sequential-five-cycle-audit-*.
 */
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { Cl, ClarityType, cvToString } from "@stacks/transactions";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  activateStakingStack,
  currentPoxCycle,
  ensureJoinWindow,
  ensureNotPreparePhase,
  fundAndStakeFastpoolThreshold,
  mineUntilBurnHeight,
  CYCLE_LENGTH,
  REWARD_RELEASE_OFFSET,
  THRESHOLD_STAKE_USTX,
} from "./activate-protocol";

const STX = 1_000_000;
const JOIN = 100 * STX;
const POT_SPONSOR = 1_000 * STX;
const FASTPOOL_LIQ = 1_000_000 * STX;
const PLATFORM_SPONSOR = 5_000 * STX;
const PLATFORM_SPONSOR_CYCLES = 10;
const JOINERS = 3;
const DEPLOY_POX_CYCLE = 1;
const REWARD_CYCLES = [2, 3, 4] as const;
const LAST_REWARD_CYCLE = REWARD_CYCLES[REWARD_CYCLES.length - 1]!;
const CLOCK_THROUGH_CYCLE = LAST_REWARD_CYCLE + 1;
const MAX_PARTS = 3;
/** Sats a platform sponsor owes a pot that meets both rules below; paid once, with the first claim. */
const SPONSOR_SCORE = 500;

const RULE_LIST = Cl.list([
  Cl.tuple({
    label: Cl.stringAscii("rule-1 participant count"),
    state: Cl.bool(true),
    required: Cl.uint(3),
    score: Cl.uint(300),
  }),
  Cl.tuple({
    label: Cl.stringAscii("rule-2 start window"),
    state: Cl.bool(true),
    required: Cl.uint(2),
    score: Cl.uint(200),
  }),
]);

type LogRow = {
  scenario: string;
  step: string;
  caller: string;
  contract: string;
  fn: string;
  result: string;
  burn: number;
  stacks: number;
  poxCycle: number;
};

const log: LogRow[] = [];
const findings: string[] = [];
const snaps: { label: string; burn: number; pox: number; rows: Record<string, { stx: string; sbtc: string }> }[] = [];
const summaries: Record<string, unknown>[] = [];

function isOk(r: { type?: string | number } | undefined): boolean {
  return !!r && r.type === ClarityType.ResponseOk;
}
function isErr(r: { type?: string | number } | undefined): boolean {
  return !!r && r.type === ClarityType.ResponseErr;
}
function resultLabel(r: { type?: string | number; value?: { value?: unknown } } | undefined): string {
  if (!r) return "none";
  if (isOk(r)) return "ok";
  if (r.type === ClarityType.BoolTrue || r.type === "true") return "ok";
  if (isErr(r)) {
    const code = r.value?.value;
    return code === undefined ? "err" : `err u${code}`;
  }
  return JSON.stringify(r);
}

function expectResult(label: string, result: Parameters<typeof resultLabel>[0], expected = "ok"): void {
  expect(resultLabel(result), label).toBe(expected);
}

function stx(addr: string): bigint {
  return simnet.getAssetsMap().get("STX")?.get(addr) ?? 0n;
}
function sbtc(addr: string): bigint {
  for (const [k, m] of simnet.getAssetsMap()) {
    if (k.toLowerCase().includes("sbtc")) return m.get(addr) ?? 0n;
  }
  return 0n;
}

function parseCycles(result: unknown): { index: number; cycle: string }[] {
  const list = (result as { value?: unknown[] })?.value ?? (result as unknown[]);
  if (!Array.isArray(list)) return [{ index: 0, cycle: JSON.stringify(result) }];
  return list.map((item, index) => ({
    index,
    cycle: String((item as { value?: unknown })?.value ?? item),
  }));
}

function uintish(cv: unknown): string {
  const walk = (value: unknown): string | undefined => {
    if (typeof value === "bigint") return value.toString();
    if (typeof value === "number") return String(value);
    if (typeof value === "string" && /^\d+$/.test(value)) return value;
    if (value && typeof value === "object" && "value" in value) return walk((value as { value: unknown }).value);
    return undefined;
  };
  return walk(cv) ?? JSON.stringify(cv);
}

function unwrapCv(node: unknown): unknown {
  if (node === null || node === undefined) return node;
  if (typeof node !== "object") return node;
  const n = node as { type?: string | number; value?: unknown; data?: unknown };
  if (n.type === ClarityType.OptionalNone || n.type === "none") return null;
  if (n.type === ClarityType.OptionalSome || n.type === "some") return unwrapCv(n.value);
  if (n.type === ClarityType.ResponseOk || n.type === "ok") return unwrapCv(n.value);
  if (n.type === ClarityType.ResponseErr || n.type === "err") return unwrapCv(n.value);
  if (n.type === ClarityType.Tuple || n.type === "tuple") {
    const inner = (n.value ?? n.data) as unknown;
    if (inner && typeof inner === "object" && "data" in (inner as object)) {
      const data = (inner as { data: Record<string, unknown> }).data;
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(data)) out[k] = unwrapCv(v);
      return out;
    }
    if (inner && typeof inner === "object" && !Array.isArray(inner)) {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(inner as Record<string, unknown>)) out[k] = unwrapCv(v);
      return out;
    }
    return inner;
  }
  if ("value" in n) return unwrapCv(n.value);
  return node;
}

function potDetailsBalance(result: unknown): {
  potValue: string;
  potRewardAmount: string;
  potSponsorAmount: string;
  potLocked: unknown;
  raw: Record<string, unknown> | null;
} {
  const t = unwrapCv(result);
  if (!t || typeof t !== "object") {
    return { potValue: "n/a", potRewardAmount: "n/a", potSponsorAmount: "n/a", potLocked: null, raw: null };
  }
  const rec = t as Record<string, unknown>;
  return {
    potValue: uintish(rec["pot-value"]),
    potRewardAmount: uintish(rec["pot-reward-amount"]),
    potSponsorAmount: uintish(rec["pot-sponsor-amount"]),
    potLocked: rec["pot-locked"],
    raw: {
      "pot-value": rec["pot-value"],
      "pot-reward-amount": rec["pot-reward-amount"],
      "pot-sponsor-amount": rec["pot-sponsor-amount"],
      "pot-locked": rec["pot-locked"],
      "pot-cancelled": rec["pot-cancelled"],
      "winners-values": rec["winners-values"],
      "pot-claimer-address": rec["pot-claimer-address"],
    },
  };
}

/** err_pot_claim_not_reached in sequential.clar */
const ERR_CLAIM_NOT_REACHED = "err u1402";

describe("sequential pot five-cycle three-participant audit", () => {
  const accounts = simnet.getAccounts();
  const platform = accounts.get("deployer")!;
  const potDeployer = accounts.get("wallet_2")!;
  const j1 = accounts.get("wallet_1")!;
  const j2 = accounts.get("wallet_3")!;
  const j3 = accounts.get("wallet_4")!;
  const potSponsorA = accounts.get("wallet_5")!;
  const potSponsorB = accounts.get("wallet_6")!;
  const lp = accounts.get("wallet_7")!;
  const extra = accounts.get("wallet_8")!;
  /** Claims for others, so that a winner's sBTC is only the winner's share. */
  const claimer = extra;
  const treasury = cvToString(simnet.callReadOnlyFn("stackspots", "get-platform-treasury", [], platform).result);
  /** STX of joiners and pot sponsors before they pay into a pot; set by ensureDeployAtCycle1. */
  let fundersStx = new Map<string, bigint>();
  const joiners = [
    { name: "wallet_1", address: j1 },
    { name: "wallet_3", address: j2 },
    { name: "wallet_4", address: j3 },
  ];

  const sequentialSrc = readFileSync(resolve("contracts/sequential.clar"), "utf8");
  const sponsorSrc = readFileSync(resolve("contracts/stackspot-sponsor.clar"), "utf8");
  const initAdminSrc = readFileSync(resolve("contracts/init-admin.clar"), "utf8");

  const genesisSeq = `${platform}.sequential`;
  const genesisSponsor = `${platform}.stackspot-sponsor`;

  function ids(extraAddrs: Record<string, string> = {}) {
    return {
      platform,
      potDeployer,
      wallet_1: j1,
      wallet_3: j2,
      wallet_4: j3,
      potSponsorA,
      potSponsorB,
      lp,
      extra,
      genesisSequential: genesisSeq,
      genesisSponsor,
      sponsor1: `${platform}.sponsor-1`,
      sponsor2: `${platform}.sponsor-2`,
      stackspots: `${platform}.stackspots`,
      fastpool: `${platform}.fastpool`,
      simPox5: `${platform}.sim-pox-5`,
      ...extraAddrs,
    };
  }

  function snapshot(label: string, addrs: Record<string, string>) {
    const rows: Record<string, { stx: string; sbtc: string }> = {};
    for (const [name, addr] of Object.entries(addrs)) {
      rows[name] = { stx: stx(addr).toString(), sbtc: sbtc(addr).toString() };
    }
    snaps.push({ label, burn: simnet.burnBlockHeight, pox: currentPoxCycle(platform), rows });
    console.log(`SNAP ${label} burn=${simnet.burnBlockHeight} pox=${currentPoxCycle(platform)} ${JSON.stringify(rows)}`);
    return rows;
  }

  function record(
    scenario: string,
    step: string,
    caller: string,
    contract: string,
    fn: string,
    result: { type?: string | number; value?: { value?: unknown } } | undefined
  ) {
    const row: LogRow = {
      scenario,
      step,
      caller,
      contract,
      fn,
      result: resultLabel(result),
      burn: simnet.burnBlockHeight,
      stacks: simnet.blockHeight,
      poxCycle: currentPoxCycle(platform),
    };
    log.push(row);
    console.log(`SEQ5 ${scenario} ${step} ${fn} => ${row.result} burn=${row.burn} pox=${row.poxCycle}`);
    return row;
  }

  function call(
    scenario: string,
    step: string,
    contract: string,
    fn: string,
    args: unknown[],
    caller: string
  ) {
    try {
      const res = simnet.callPublicFn(contract, fn, args as never, caller);
      record(scenario, step, caller, contract, fn, res.result);
      return res;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      findings.push(`${scenario} ${step} runtime: ${msg}`);
      console.log(`SEQ5 ${scenario} ${step} RUNTIME ${msg}`);
      record(scenario, step, caller, contract, fn, undefined);
      return { result: undefined };
    }
  }

  function read(scenario: string, step: string, contract: string, fn: string, args: unknown[], caller: string) {
    try {
      const res = simnet.callReadOnlyFn(contract, fn, args as never, caller);
      record(scenario, step, caller, contract, fn, res.result);
      return res;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      findings.push(`${scenario} ${step} read runtime: ${msg}`);
      record(scenario, step, caller, contract, fn, undefined);
      return { result: undefined };
    }
  }

  function selfOf(owner: string, name: string) {
    return Cl.contractPrincipal(owner, name);
  }
  function potId(owner: string, name: string) {
    return `${owner}.${name}`;
  }

  function deploySeq(scenario: string, name: string, owner: string) {
    const deployed = simnet.deployContract(name, sequentialSrc, { clarityVersion: 7 }, owner);
    record(scenario, "deploy", owner, potId(owner, name), "deployContract", deployed.result);
    const copyHash = simnet.callReadOnlyFn(
      "stackspots",
      "is-contract-allowed-hash",
      [selfOf(owner, name)],
      platform
    );
    record(scenario, "copy-hash-allowed", platform, `${platform}.stackspots`, "is-contract-allowed-hash", copyHash.result);
    expect(copyHash.result, `${scenario} copy hash is approved`).toBeBool(true);
    return deployed;
  }

  function initSeq(
    scenario: string,
    name: string,
    owner: string,
    sponsors: ReturnType<typeof Cl.contractPrincipal>[],
    caller = owner
  ) {
    return call(
      scenario,
      caller === owner ? `init-${sponsors.length}-ps` : "init-unauth",
      potId(owner, name),
      "init-pot",
      [
        Cl.uint(JOIN),
        Cl.uint(MAX_PARTS),
        Cl.stringAscii(name),
        selfOf(owner, name),
        Cl.list(sponsors),
      ],
      caller
    );
  }

  function joinThree(scenario: string, id: string) {
    for (const joiner of joiners) {
      const joined = call(scenario, `join-${joiner.name}`, id, "join-pot", [Cl.uint(JOIN)], joiner.address);
      expectResult(`${scenario} ${joiner.name} join`, joined.result);
    }
  }

  function addPotSponsors(scenario: string, id: string, count: 0 | 1 | 2) {
    if (count >= 1) {
      const a = call(scenario, "pot-sponsor-A", id, "join-pot-as-sponsor", [Cl.uint(POT_SPONSOR)], potSponsorA);
      expectResult(`${scenario} pot-sponsor-A`, a.result);
    }
    if (count >= 2) {
      const b = call(scenario, "pot-sponsor-B", id, "join-pot-as-sponsor", [Cl.uint(POT_SPONSOR)], potSponsorB);
      expectResult(`${scenario} pot-sponsor-B`, b.result);
    }
  }

  function startSeq(scenario: string, owner: string, name: string) {
    ensureJoinWindow(platform, [lp], 40);
    ensureNotPreparePhase(platform);
    return call(scenario, "start-pot", potId(owner, name), "start-pot", [selfOf(owner, name)], owner);
  }

  function mineUntilPoxAtLeast(scenario: string, target: number) {
    while (currentPoxCycle(platform) < target) {
      const nextBoundary = (currentPoxCycle(platform) + 1) * CYCLE_LENGTH;
      mineUntilBurnHeight(platform, nextBoundary, [lp]);
    }
    ensureNotPreparePhase(platform);
    record(scenario, `mined-to-pox-${target}`, platform, `${platform}.sim-pox-5`, "current-pox-reward-cycle", {
      type: ClarityType.ResponseOk,
      value: { value: currentPoxCycle(platform) },
    });
    return currentPoxCycle(platform);
  }

  /** After reaching the due PoX cycle, mine +3 days (432 burn blocks) before claim. */
  function mineClaimWindow(scenario: string, targetPox: number) {
    mineUntilPoxAtLeast(scenario, targetPox);
    const afterThreeDays = simnet.burnBlockHeight + REWARD_RELEASE_OFFSET;
    mineUntilBurnHeight(platform, afterThreeDays, [lp]);
    ensureNotPreparePhase(platform);
    record(scenario, `claim-window-plus-3d-pox-${targetPox}`, platform, `${platform}.sim-pox-5`, "current-pox-reward-cycle", {
      type: ClarityType.ResponseOk,
      value: { value: currentPoxCycle(platform) },
    });
    findings.push(
      `${scenario} claim-window poxTarget=${targetPox} pox=${currentPoxCycle(platform)} burn=${simnet.burnBlockHeight} plus3d=${REWARD_RELEASE_OFFSET}`
    );
    return currentPoxCycle(platform);
  }

  function readPotDetails(scenario: string, step: string, id: string, caller: string) {
    const res = read(scenario, step, id, "get-pot-details", [], caller);
    const bal = potDetailsBalance(res.result);
    findings.push(
      `${scenario} ${step} pot-value=${bal.potValue} pot-reward-amount=${bal.potRewardAmount} pot-sponsor-amount=${bal.potSponsorAmount} locked=${JSON.stringify(bal.potLocked)}`
    );
    return { result: res.result, ...bal };
  }

  function claimOnce(
    scenario: string,
    step: string,
    owner: string,
    name: string,
    caller: string,
    sponsors: ReturnType<typeof Cl.contractPrincipal>[]
  ) {
    const id = potId(owner, name);
    const claim = call(scenario, step, id, "claim-pot-reward", [selfOf(owner, name), Cl.list(sponsors)], caller);
    const details = readPotDetails(scenario, `${step}-get-pot-details`, id, owner);
    return { ...claim, details };
  }

  function readClaimState(scenario: string, id: string, caller: string) {
    const due = read(scenario, "unpaid-due-count", id, "unpaid-due-count", [], caller);
    const can = read(scenario, "can-claim-pot", id, "can-claim-pot", [], caller);
    const cycles = read(scenario, "get-reward-cycles", id, "get-reward-cycles", [], caller);
    const winner = read(scenario, "get-winner", id, "get-winner", [], caller);
    return {
      due: uintish(due.result),
      can: resultLabel(can.result) === "ok" ? JSON.stringify(can.result) : resultLabel(can.result),
      cycles: parseCycles(cycles.result),
      winner: JSON.stringify(winner.result).slice(0, 240),
    };
  }

  /** sBTC of everyone who gets a part of a claim. */
  function sbtcOfReceivers(owner: string): Map<string, bigint> {
    return new Map([j1, j2, j3, owner, claimer, treasury].map((addr) => [addr, sbtc(addr)]));
  }

  /**
   * Checks what one claim did: the winners of all cycles up to `rewardCycle` are marked as paid, only the
   * ones who were still due got sBTC, in equal parts, and the yield was split 90% winners, 7% owner (5% as
   * owner, 2% as starter), 2% claimer and 1% platform treasury.
   */
  function expectWinnersPaid(
    label: string,
    owner: string,
    name: string,
    rewardCycle: number,
    dueBefore: number,
    before: Map<string, bigint>
  ) {
    const paidUntil = REWARD_CYCLES.filter((cycle) => cycle <= rewardCycle).length;
    const gain = (addr: string) => sbtc(addr) - before.get(addr)!;

    REWARD_CYCLES.forEach((cycle, index) => {
      expect(
        simnet.getMapEntry(potId(owner, name), "reward-cycles", Cl.uint(index)),
        `${label}: winner ${index}`
      ).toBeSome(Cl.tuple({ "winner-id": Cl.uint(index), cycle: Cl.uint(cycle), claimed: Cl.bool(index < paidUntil) }));
    });

    const paidNow = joiners.slice(paidUntil - dueBefore, paidUntil).map((joiner) => gain(joiner.address));
    expect(paidNow[0], `${label}: winners get sBTC`).toBeGreaterThan(0n);
    expect(new Set(paidNow).size, `${label}: winners paid together get the same amount`).toBe(1);
    joiners.forEach((joiner, index) => {
      if (index < paidUntil - dueBefore || index >= paidUntil) {
        expect(gain(joiner.address), `${label}: ${joiner.name} is not due`).toBe(0n);
      }
    });

    const toWinners = paidNow.reduce((sum, amount) => sum + amount, 0n);
    const paidOut = [...before.keys()].reduce((sum, addr) => sum + gain(addr), 0n);
    const shares: [string, bigint, bigint][] = [
      ["winners", toWinners, 90n],
      ["owner", gain(owner), 7n],
      ["claimer", gain(claimer), 2n],
      ["treasury", gain(treasury), 1n],
    ];
    for (const [who, got, percent] of shares) {
      // Every share is rounded to whole sats, so allow a few sats of difference
      const difference = Number(got) - (Number(paidOut) * Number(percent)) / 100;
      expect(Math.abs(difference), `${label}: ${who} got ${got} of ${paidOut} sats`).toBeLessThan(5);
    }
  }

  /** The pot is finished: it ended, holds no STX and at most a rounding rest of sBTC. */
  function expectPotSettled(label: string, id: string) {
    expect(simnet.getDataVar(id, "pot-session-ended"), `${label}: session ended`).toBeBool(true);
    expect(stx(id), `${label}: STX left in the pot`).toBe(0n);
    expect(sbtc(id), `${label}: sats left in the pot`).toBeLessThan(BigInt(JOINERS));
  }

  /** Joiners and pot sponsors have all STX they had before the pot. */
  function expectFundersRepaid(label: string) {
    for (const [addr, amount] of fundersStx) {
      expect(stx(addr), `${label}: STX returned to ${addr}`).toBe(amount);
    }
  }

  /** The platform sponsor paid this pot (its first ticket) exactly what its rules promise. */
  function expectSponsorPaid(label: string, sponsorId: string) {
    expect(simnet.getMapEntry(sponsorId, "ticket-paid", Cl.uint(1)), `${label}: ${sponsorId}`).toBeSome(Cl.uint(SPONSOR_SCORE));
  }

  /** Land in cycle 1 join window so start records c2, c3, c4. */
  function ensureDeployAtCycle1(scenario: string) {
    mineUntilPoxAtLeast(scenario, DEPLOY_POX_CYCLE);
    ensureJoinWindow(platform, [lp], 40);
    ensureNotPreparePhase(platform);
    const pox = currentPoxCycle(platform);
    record(scenario, "deploy-pox-cycle", platform, `${platform}.sim-pox-5`, "current-pox-reward-cycle", {
      type: ClarityType.ResponseOk,
      value: { value: pox },
    });
    expect(pox, `${scenario} deploy cycle`).toBe(DEPLOY_POX_CYCLE);
    fundersStx = new Map([j1, j2, j3, potSponsorA, potSponsorB].map((addr) => [addr, stx(addr)]));
    return pox;
  }

  /**
   * Claim windows: reward cycle N is due when current-pox > N, then +3-day burn.
   * c2 → pox 3 + 432, c3 → pox 4 + 432, c4 → pox 5 + 432.
   */
  function runRewardWindowClaims(
    scenario: string,
    owner: string,
    name: string,
    poxAtStart: number,
    claimAt: number[],
    claimSponsors: ReturnType<typeof Cl.contractPrincipal>[]
  ) {
    const id = potId(owner, name);
    const recorded = parseCycles(simnet.callReadOnlyFn(id, "get-reward-cycles", [], owner).result);
    const recordedNums = recorded.map((r) => Number(r.cycle));
    findings.push(
      `${scenario} recorded-cycles ${JSON.stringify(recorded)} poxAtStart=${poxAtStart} claimAt=${JSON.stringify(claimAt)}`
    );
    expect(poxAtStart, `${scenario} start cycle`).toBe(DEPLOY_POX_CYCLE);
    expect(recordedNums, `${scenario} recorded cycles`).toEqual([...REWARD_CYCLES]);
    expect(claimAt, `${scenario} must claim in the last window`).toContain(LAST_REWARD_CYCLE);

    const stakedStx = stx(id);
    let unpaid = 0;
    const claims: Record<string, unknown>[] = [];
    for (const rewardCycle of REWARD_CYCLES) {
      const windowPox = rewardCycle + 1;
      const actual = mineClaimWindow(scenario, windowPox);
      snapshot(`${scenario}-pre-claim-c${rewardCycle}`, ids({ [name]: id }));
      const state = readClaimState(scenario, id, owner);
      unpaid += 1;
      expect(state.due, `${scenario} c${rewardCycle} winners due`).toBe(String(unpaid));
      const doClaim = claimAt.includes(rewardCycle);
      if (!doClaim) {
        findings.push(`${scenario} c${rewardCycle} SKIP claim window pox=${actual} due=${state.due}`);
        claims.push({ rewardCycle, windowPox, actual, skipped: true, due: state.due });
        continue;
      }
      const before = sbtcOfReceivers(owner);
      const claim = claimOnce(scenario, `claim-c${rewardCycle}`, owner, name, claimer, claimSponsors);
      expectResult(`${scenario} claim c${rewardCycle}`, claim.result);
      expectWinnersPaid(`${scenario} c${rewardCycle}`, owner, name, rewardCycle, unpaid, before);
      unpaid = 0;
      // The genesis pot is deployed before activateStakingStack sets the 2,100-block cycle. It keeps the old
      // length of 1,050 blocks, so only pots deployed later show when the STX really comes back.
      if (rewardCycle !== LAST_REWARD_CYCLE && id !== genesisSeq) {
        expect(stx(id), `${scenario} c${rewardCycle}: STX stays in the pot until the stake ends`).toBe(stakedStx);
      }
      const post = snapshot(`${scenario}-post-claim-c${rewardCycle}`, ids({ [name]: id }));
      const details = claim.details;
      const line =
        `SBTC ${scenario} c${rewardCycle} windowPox=${actual} claim=${resultLabel(claim.result)} due=${state.due}` +
        ` get-pot-details value=${details.potValue} reward=${details.potRewardAmount} sponsor=${details.potSponsorAmount}` +
        ` pot=${post[name]?.sbtc} w1=${post.wallet_1?.sbtc} w3=${post.wallet_3?.sbtc} w4=${post.wallet_4?.sbtc}` +
        ` psA=${post.potSponsorA?.sbtc} genesisPs=${post.genesisSponsor?.sbtc} fastpool=${post.fastpool?.sbtc}`;
      findings.push(line);
      claims.push({
        rewardCycle,
        windowPox,
        actual,
        skipped: false,
        result: resultLabel(claim.result),
        due: state.due,
        winner: state.winner,
        potDetails: {
          potValue: details.potValue,
          potRewardAmount: details.potRewardAmount,
          potSponsorAmount: details.potSponsorAmount,
          potLocked: details.potLocked,
        },
        sbtc: {
          pot: post[name]?.sbtc,
          w1: post.wallet_1?.sbtc,
          w3: post.wallet_3?.sbtc,
          w4: post.wallet_4?.sbtc,
        },
      });
    }
    expectPotSettled(scenario, id);
    expectFundersRepaid(scenario);
    return { recorded, recordedNums, poxAtStart, claimAt, clockThrough: currentPoxCycle(platform), claims };
  }

  function fundGenesisPlatformSponsor(scenario: string) {
    return call(
      scenario,
      "genesis-sponsor-platform",
      genesisSponsor,
      "sponsor-platform",
      [
        Cl.uint(PLATFORM_SPONSOR),
        Cl.uint(PLATFORM_SPONSOR_CYCLES),
        Cl.stringAscii("https://stackspots.example/seq-audit.png"),
        Cl.stringAscii("sequential five-cycle audit genesis sponsor"),
        RULE_LIST,
      ],
      platform
    );
  }

  function deployPlatformSponsorCopy(name: "sponsor-1" | "sponsor-2") {
    const deployed = simnet.deployContract(name, sponsorSrc, { clarityVersion: 7 }, platform);
    record("sponsors", `deploy-${name}`, platform, `${platform}.${name}`, "deployContract", deployed.result);
    const allow = call(
      "sponsors",
      `allowlist-${name}`,
      `${platform}.stackspots`,
      "update-platform-sponsor-contract",
      [Cl.contractPrincipal(platform, name), Cl.bool(true)],
      platform
    );
    const funded = call(
      "sponsors",
      `sponsor-platform-${name}`,
      `${platform}.${name}`,
      "sponsor-platform",
      [
        Cl.uint(PLATFORM_SPONSOR),
        Cl.uint(PLATFORM_SPONSOR_CYCLES),
        Cl.stringAscii(`https://stackspots.example/${name}.png`),
        Cl.stringAscii(`sequential five-cycle ${name}`),
        RULE_LIST,
      ],
      platform
    );
    return { deployed: resultLabel(deployed.result), allow: resultLabel(allow.result), funded: resultLabel(funded.result) };
  }

  beforeEach(() => {
    snapshot("pre-boot", ids());
    const initAdmin = simnet.deployContract("init-admin-late", initAdminSrc, { clarityVersion: 7 }, platform);
    record("boot", "init-admin-late", platform, `${platform}.init-admin-late`, "deployContract", initAdmin.result);
    const genesisHash = simnet.callReadOnlyFn(
      "stackspots",
      "is-contract-allowed-hash",
      [Cl.contractPrincipal(platform, "sequential")],
      platform
    );
    record("boot", "genesis-sequential-hash-allowed", platform, `${platform}.stackspots`, "is-contract-allowed-hash", genesisHash.result);
    const sponsorAllowed = simnet.callReadOnlyFn(
      "stackspots",
      "validate-platform-sponsor-contract",
      [Cl.contractPrincipal(platform, "stackspot-sponsor")],
      platform
    );
    record(
      "boot",
      "genesis-sponsor-hash-allowed",
      platform,
      `${platform}.stackspots`,
      "validate-platform-sponsor-contract",
      sponsorAllowed.result
    );
    activateStakingStack(platform, [lp]);
    const liq = simnet.transferSTX(FASTPOOL_LIQ, `${platform}.fastpool`, lp);
    record("boot", "wallet_7-fastpool-liq", lp, `${platform}.fastpool`, "transferSTX", liq.result);
    fundAndStakeFastpoolThreshold(platform, lp);
    ensureJoinWindow(platform, [lp], 40);
    snapshot("post-boot", ids());
  });

  afterAll(() => {
    mkdirSync(resolve("reports"), { recursive: true });
    const payload = {
      identities: ids(),
      joiners: JOINERS,
      deployPoxCycle: DEPLOY_POX_CYCLE,
      rewardCycles: [...REWARD_CYCLES],
      clockThroughCycle: CLOCK_THROUGH_CYCLE,
      sequentialSource: resolve("contracts/sequential.clar"),
      maxParticipants: MAX_PARTS,
      joinAmountUstx: JOIN,
      potSponsorUstx: POT_SPONSOR,
      platformSponsorUstx: PLATFORM_SPONSOR,
      cycleLength: CYCLE_LENGTH,
      thresholdStakeUstx: THRESHOLD_STAKE_USTX.toString(),
      summaries,
      log,
      findings,
      snaps,
    };
    writeFileSync(resolve("reports/sequential-five-cycle-audit-run.json"), JSON.stringify(payload, null, 2));

    const byScenario = new Map<string, LogRow[]>();
    for (const row of log) {
      const list = byScenario.get(row.scenario) ?? [];
      list.push(row);
      byScenario.set(row.scenario, list);
    }
    const lines = [
      "# Sequential pot five-cycle three-participant audit",
      "",
      `Generated: ${new Date().toISOString()}`,
      "",
      `- Participants: **${JOINERS}** (wallet_1, wallet_3, wallet_4)`,
      `- Deploy / start at PoX **cycle ${DEPLOY_POX_CYCLE}** → recorded windows **c${REWARD_CYCLES.join(", c")}**`,
      `- Claim window for cycle N: current-pox > N, then **+${REWARD_RELEASE_OFFSET} burn (~3 days)** before claim (c2@3+3d, c3@4+3d, c4@5+3d)`,
      `- Source copies: \`${resolve("contracts/sequential.clar")}\``,
      `- Genesis: init-admin-late, sequential hash allowlist, stackspot-sponsor allowlist, Fastpool threshold ${THRESHOLD_STAKE_USTX}`,
      "",
      "## Scenario summaries",
      "",
    ];
    for (const s of summaries) {
      lines.push("```json", JSON.stringify(s, null, 2), "```", "");
    }
    lines.push("## Pot balance after each claim (`get-pot-details`)", "");
    lines.push(
      "`pot-value` is unlocked STX if `stx-get-balance > 0`, else locked STX. `pot-reward-amount` is sBTC on the pot. Read after every `claim-pot-reward`.",
      "",
      "| scenario | step | pot-value | pot-reward-amount | pot-sponsor-amount | locked |",
      "| --- | --- | ---: | ---: | ---: | --- |"
    );
    for (const f of findings) {
      const m = f.match(
        /^(\S+) (\S+) pot-value=(\S+) pot-reward-amount=(\S+) pot-sponsor-amount=(\S+) locked=(.*)$/
      );
      if (m) {
        lines.push(`| ${m[1]} | ${m[2]} | ${m[3]} | ${m[4]} | ${m[5]} | ${m[6]} |`);
      }
    }
    lines.push("", "## Findings", "");
    for (const f of findings) lines.push(`- ${f}`);
    lines.push("", "## Transaction log", "", "| scenario | step | fn | result | burn | pox |", "| --- | --- | --- | ---: | ---: |");
    for (const row of log) {
      lines.push(`| ${row.scenario} | ${row.step} | ${row.fn} | ${row.result} | ${row.burn} | ${row.poxCycle} |`);
    }
    writeFileSync(resolve("reports/sequential-five-cycle-audit.md"), `${lines.join("\n")}\n`);

    const csv = ["scenario,step,fn,result,burn,pox,caller,contract", ...log.map((r) =>
      [r.scenario, r.step, r.fn, r.result, r.burn, r.poxCycle, r.caller, r.contract].join(",")
    )].join("\n");
    writeFileSync(resolve("reports/sequential-five-cycle-audit-log.csv"), `${csv}\n`);
  });

  it("boot: genesis sequential hash and Fastpool threshold", () => {
    expect(
      simnet.callReadOnlyFn("stackspots", "is-contract-allowed-hash", [selfOf(platform, "sequential")], platform).result
    ).toBeBool(true);
    expect(
      simnet.callReadOnlyFn("stackspots", "validate-platform-sponsor-contract", [selfOf(platform, "stackspot-sponsor")], platform).result
    ).toBeBool(true);
    expect(stx(`${platform}.fastpool`)).toBeGreaterThanOrEqual(BigInt(FASTPOOL_LIQ));
  });

  it("C1 — cycle-1 deploy, claim windows c2, c3, c4 (through cycle 5)", () => {
    const name = "seq-c1";
    ensureDeployAtCycle1("C1");
    deploySeq("C1", name, potDeployer);
    expect(resultLabel(initSeq("C1", name, potDeployer, []).result)).toBe("ok");
    joinThree("C1", potId(potDeployer, name));
    addPotSponsors("C1", potId(potDeployer, name), 1);
    expect(stx(potId(potDeployer, name))).toBe(BigInt(JOIN * JOINERS + POT_SPONSOR));
    const poxAtStart = currentPoxCycle(platform);
    expect(resultLabel(startSeq("C1", potDeployer, name).result)).toBe("ok");
    const run = runRewardWindowClaims("C1", potDeployer, name, poxAtStart, [2, 3, 4], []);
    summaries.push({ scenario: "C1", platformSponsors: 0, potSponsors: 1, ...run });
  });

  it("C2 — cycle-1 deploy, skip c2, claim c3 and c4", () => {
    const name = "seq-c2";
    ensureDeployAtCycle1("C2");
    deploySeq("C2", name, potDeployer);
    expect(resultLabel(initSeq("C2", name, potDeployer, []).result)).toBe("ok");
    joinThree("C2", potId(potDeployer, name));
    addPotSponsors("C2", potId(potDeployer, name), 1);
    const poxAtStart = currentPoxCycle(platform);
    expect(resultLabel(startSeq("C2", potDeployer, name).result)).toBe("ok");
    const run = runRewardWindowClaims("C2", potDeployer, name, poxAtStart, [3, 4], []);
    summaries.push({ scenario: "C2", platformSponsors: 0, potSponsors: 1, ...run });
  });

  it("C3 — cycle-1 deploy, skip c2 and c3, claim c4 only", () => {
    const name = "seq-c3";
    ensureDeployAtCycle1("C3");
    deploySeq("C3", name, potDeployer);
    expect(resultLabel(initSeq("C3", name, potDeployer, []).result)).toBe("ok");
    joinThree("C3", potId(potDeployer, name));
    addPotSponsors("C3", potId(potDeployer, name), 1);
    const poxAtStart = currentPoxCycle(platform);
    expect(resultLabel(startSeq("C3", potDeployer, name).result)).toBe("ok");
    const run = runRewardWindowClaims("C3", potDeployer, name, poxAtStart, [4], []);
    summaries.push({ scenario: "C3", platformSponsors: 0, potSponsors: 1, ...run });
  });

  it("S2 — cycle-1 copy + genesis platform sponsor, claim c2,c3,c4", () => {
    const funded = fundGenesisPlatformSponsor("S2");
    expectResult("S2 genesis-sponsor-platform", funded.result);
    ensureDeployAtCycle1("S2");
    const name = "seq-s2";
    deploySeq("S2", name, potDeployer);
    const init = initSeq("S2", name, potDeployer, [Cl.contractPrincipal(platform, "stackspot-sponsor")]);
    expect(resultLabel(init.result)).toBe("ok");
    joinThree("S2", potId(potDeployer, name));
    addPotSponsors("S2", potId(potDeployer, name), 1);
    const poxAtStart = currentPoxCycle(platform);
    expect(resultLabel(startSeq("S2", potDeployer, name).result)).toBe("ok");
    const run = runRewardWindowClaims("S2", potDeployer, name, poxAtStart, [2, 3, 4], [
      Cl.contractPrincipal(platform, "stackspot-sponsor"),
    ]);
    expectSponsorPaid("S2", genesisSponsor);
    summaries.push({ scenario: "S2", platformSponsors: 1, potSponsors: 1, genesisSponsor: resultLabel(funded.result), ...run });
  });

  it("S3 — cycle-1 copy + two platform-sponsor copies, claim c2,c3,c4", () => {
    const s1 = deployPlatformSponsorCopy("sponsor-1");
    const s2 = deployPlatformSponsorCopy("sponsor-2");
    expect(s1.funded).toBe("ok");
    expect(s2.funded).toBe("ok");
    ensureDeployAtCycle1("S3");
    const name = "seq-s3";
    deploySeq("S3", name, potDeployer);
    const init = initSeq("S3", name, potDeployer, [
      Cl.contractPrincipal(platform, "sponsor-1"),
      Cl.contractPrincipal(platform, "sponsor-2"),
    ]);
    expect(resultLabel(init.result)).toBe("ok");
    joinThree("S3", potId(potDeployer, name));
    addPotSponsors("S3", potId(potDeployer, name), 2);
    expect(stx(potId(potDeployer, name))).toBe(BigInt(JOIN * JOINERS + POT_SPONSOR * 2));
    const poxAtStart = currentPoxCycle(platform);
    expect(resultLabel(startSeq("S3", potDeployer, name).result)).toBe("ok");
    const run = runRewardWindowClaims("S3", potDeployer, name, poxAtStart, [2, 3, 4], [
      Cl.contractPrincipal(platform, "sponsor-1"),
      Cl.contractPrincipal(platform, "sponsor-2"),
    ]);
    expectSponsorPaid("S3", `${platform}.sponsor-1`);
    expectSponsorPaid("S3", `${platform}.sponsor-2`);
    summaries.push({ scenario: "S3", platformSponsors: 2, potSponsors: 2, copies: { s1, s2 }, ...run });
  });

  it("S5 — claim after deploy, after init, after partial join, after start (too early)", () => {
    const name = "seq-s5";
    const owner = potDeployer;
    const id = potId(owner, name);
    ensureDeployAtCycle1("S5");
    deploySeq("S5", name, owner);
    const cDeploy = claimOnce("S5", "claim-after-deploy", owner, name, extra, []);
    expectResult("S5 claim-after-deploy", cDeploy.result, ERR_CLAIM_NOT_REACHED);
    const init = initSeq("S5", name, owner, []);
    expect(resultLabel(init.result)).toBe("ok");
    const cInit = claimOnce("S5", "claim-after-init", owner, name, extra, []);
    expectResult("S5 claim-after-init", cInit.result, ERR_CLAIM_NOT_REACHED);
    expectResult("S5 join-only-w1", call("S5", "join-only-w1", id, "join-pot", [Cl.uint(JOIN)], j1).result);
    const cPartial = claimOnce("S5", "claim-after-one-join", owner, name, j1, []);
    expectResult("S5 claim-after-one-join", cPartial.result, ERR_CLAIM_NOT_REACHED);
    expectResult("S5 join-w3", call("S5", "join-w3", id, "join-pot", [Cl.uint(JOIN)], j2).result);
    expectResult("S5 join-w4", call("S5", "join-w4", id, "join-pot", [Cl.uint(JOIN)], j3).result);
    addPotSponsors("S5", id, 1);
    const cPreStart = claimOnce("S5", "claim-before-start", owner, name, j1, []);
    expectResult("S5 claim-before-start", cPreStart.result, ERR_CLAIM_NOT_REACHED);
    expect(resultLabel(startSeq("S5", owner, name).result)).toBe("ok");
    const cImmediate = claimOnce("S5", "claim-immediately-after-start", owner, name, j1, []);
    expectResult("S5 claim-immediately-after-start", cImmediate.result, ERR_CLAIM_NOT_REACHED);
    expect(stx(id), "S5 early claims move no STX").toBe(BigInt(JOIN * JOINERS + POT_SPONSOR));
    summaries.push({
      scenario: "S5",
      afterDeploy: resultLabel(cDeploy.result),
      afterInit: resultLabel(cInit.result),
      afterOneJoin: resultLabel(cPartial.result),
      beforeStart: resultLabel(cPreStart.result),
      afterStart: resultLabel(cImmediate.result),
    });
  });

  it("S6 — genesis .sequential (updated Clarinet source) at cycle 1, claim c2,c3,c4", () => {
    const name = "sequential";
    const owner = platform;
    ensureDeployAtCycle1("S6");
    expectResult("S6 genesis-init", initSeq("S6", name, owner, []).result);
    joinThree("S6", genesisSeq);
    addPotSponsors("S6", genesisSeq, 1);
    const poxAtStart = currentPoxCycle(platform);
    const started = startSeq("S6", owner, name);
    expectResult("S6 genesis-start", started.result);
    const run = runRewardWindowClaims("S6", owner, name, poxAtStart, [2, 3, 4], []);
    summaries.push({ scenario: "S6", genesis: true, start: resultLabel(started.result), ...run });
  });

  it("S7 — edges: unauth/dup init, join bounds, underfill start, join-after-start, claim-twice", () => {
    const name = "seq-s7";
    ensureDeployAtCycle1("S7");
    deploySeq("S7", name, potDeployer);
    const id = potId(potDeployer, name);
    const expectS7 = (step: string, fn: string, amount: number, caller: string, expected = "ok") => {
      const res = call("S7", step, id, fn, [Cl.uint(amount)], caller);
      expectResult(`S7 ${step}`, res.result, expected);
      return res;
    };
    const unauth = initSeq("S7", name, potDeployer, [], extra);
    expectResult("S7 init-unauth", unauth.result, "err u1102"); // err_admin_only
    expectResult("S7 init", initSeq("S7", name, potDeployer, []).result);
    const dup = initSeq("S7", name, potDeployer, []);
    expectResult("S7 init-dup", dup.result, "err u1409"); // err_already_init
    expectS7("join-zero", "join-pot", 0, j1, "err u1301"); // err_insufficient_amount
    expectS7("join-below-min", "join-pot", JOIN - 1, j1, "err u1301");
    expectS7("join-ok-w1", "join-pot", JOIN, j1);
    expectS7("join-dup", "join-pot", JOIN, j1, "err u1201"); // err_duplicate_participant
    const under = startSeq("S7", potDeployer, name);
    expectResult("S7 start-underfilled", under.result, "err u1303"); // err_insufficient_reward
    expectS7("join-w3", "join-pot", JOIN, j2);
    expectS7("join-w4", "join-pot", JOIN, j3);
    const fourth = expectS7("join-fourth", "join-pot", JOIN, extra, "err u1405"); // err_max_participants_reached
    expectS7("sponsor-zero", "join-pot-as-sponsor", 0, potSponsorA, "err u1301");
    expectS7("sponsor-ok", "join-pot-as-sponsor", POT_SPONSOR, potSponsorA);
    expectS7("sponsor-dup", "join-pot-as-sponsor", POT_SPONSOR, potSponsorA, "err u1202"); // err_duplicate_sponsor
    expect(stx(id), "S7 only accepted payments are in the pot").toBe(BigInt(JOIN * JOINERS + POT_SPONSOR));
    expectResult("S7 start", startSeq("S7", potDeployer, name).result);
    const afterStart = expectS7("join-after-start", "join-pot", JOIN, extra, "err u1401"); // err_pot_join_closed
    const firstCycle = REWARD_CYCLES[0];
    mineClaimWindow("S7", firstCycle + 1);
    const before = sbtcOfReceivers(potDeployer);
    const first = claimOnce("S7", `claim-c${firstCycle}`, potDeployer, name, claimer, []);
    expectResult("S7 first claim", first.result);
    expectWinnersPaid(`S7 c${firstCycle}`, potDeployer, name, firstCycle, 1, before);
    const afterFirst = sbtcOfReceivers(potDeployer);
    const twice = claimOnce("S7", "claim-twice-same-height", potDeployer, name, claimer, []);
    expectResult("S7 second claim in the same window", twice.result, ERR_CLAIM_NOT_REACHED);
    expect(sbtcOfReceivers(potDeployer), "S7 the second claim pays nobody").toEqual(afterFirst);
    summaries.push({
      scenario: "S7",
      initDup: resultLabel(dup.result),
      startUnderfilled: resultLabel(under.result),
      joinFourth: resultLabel(fourth.result),
      joinAfterStart: resultLabel(afterStart.result),
      claim1: resultLabel(first.result),
      claimTwice: resultLabel(twice.result),
    });
  });

  it("S8 — two updated sequential copies, shared c2/c3/c4 windows through cycle 5", () => {
    deployPlatformSponsorCopy("sponsor-1");
    deployPlatformSponsorCopy("sponsor-2");
    ensureDeployAtCycle1("S8");
    deploySeq("S8a", "seq-s8a", potDeployer);
    deploySeq("S8b", "seq-s8b", potDeployer);
    expect(resultLabel(initSeq("S8a", "seq-s8a", potDeployer, []).result)).toBe("ok");
    expect(
      resultLabel(
        initSeq("S8b", "seq-s8b", potDeployer, [
          Cl.contractPrincipal(platform, "sponsor-1"),
          Cl.contractPrincipal(platform, "sponsor-2"),
        ]).result
      )
    ).toBe("ok");
    joinThree("S8a", potId(potDeployer, "seq-s8a"));
    joinThree("S8b", potId(potDeployer, "seq-s8b"));
    addPotSponsors("S8a", potId(potDeployer, "seq-s8a"), 1);
    addPotSponsors("S8b", potId(potDeployer, "seq-s8b"), 2);
    const poxAtStart = currentPoxCycle(platform);
    expect(resultLabel(startSeq("S8a", potDeployer, "seq-s8a").result)).toBe("ok");
    expect(resultLabel(startSeq("S8b", potDeployer, "seq-s8b").result)).toBe("ok");
    const recordedA = parseCycles(
      simnet.callReadOnlyFn(potId(potDeployer, "seq-s8a"), "get-reward-cycles", [], potDeployer).result
    );
    const recordedB = parseCycles(
      simnet.callReadOnlyFn(potId(potDeployer, "seq-s8b"), "get-reward-cycles", [], potDeployer).result
    );
    expect(poxAtStart, "S8 start cycle").toBe(DEPLOY_POX_CYCLE);
    expect(recordedA.map((row) => Number(row.cycle)), "S8a recorded cycles").toEqual([...REWARD_CYCLES]);
    expect(recordedB.map((row) => Number(row.cycle)), "S8b recorded cycles").toEqual([...REWARD_CYCLES]);
    const claimsA: Record<string, unknown>[] = [];
    const claimsB: Record<string, unknown>[] = [];
    for (const rewardCycle of REWARD_CYCLES) {
      const actual = mineClaimWindow("S8", rewardCycle + 1);
      const beforeA = sbtcOfReceivers(potDeployer);
      const ca = claimOnce("S8a", `claim-c${rewardCycle}`, potDeployer, "seq-s8a", claimer, []);
      expectResult(`S8a claim c${rewardCycle}`, ca.result);
      expectWinnersPaid(`S8a c${rewardCycle}`, potDeployer, "seq-s8a", rewardCycle, 1, beforeA);
      const beforeB = sbtcOfReceivers(potDeployer);
      const cb = claimOnce(
        "S8b",
        `claim-c${rewardCycle}`,
        potDeployer,
        "seq-s8b",
        claimer,
        [Cl.contractPrincipal(platform, "sponsor-1"), Cl.contractPrincipal(platform, "sponsor-2")]
      );
      expectResult(`S8b claim c${rewardCycle}`, cb.result);
      expectWinnersPaid(`S8b c${rewardCycle}`, potDeployer, "seq-s8b", rewardCycle, 1, beforeB);
      snapshot(`S8-post-c${rewardCycle}`, ids({ "seq-s8a": potId(potDeployer, "seq-s8a"), "seq-s8b": potId(potDeployer, "seq-s8b") }));
      findings.push(`S8 c${rewardCycle} windowPox=${actual} a=${resultLabel(ca.result)} b=${resultLabel(cb.result)}`);
      claimsA.push({
        rewardCycle,
        actual,
        result: resultLabel(ca.result),
        potDetails: {
          potValue: ca.details.potValue,
          potRewardAmount: ca.details.potRewardAmount,
          potSponsorAmount: ca.details.potSponsorAmount,
          potLocked: ca.details.potLocked,
        },
      });
      claimsB.push({
        rewardCycle,
        actual,
        result: resultLabel(cb.result),
        potDetails: {
          potValue: cb.details.potValue,
          potRewardAmount: cb.details.potRewardAmount,
          potSponsorAmount: cb.details.potSponsorAmount,
          potLocked: cb.details.potLocked,
        },
      });
    }
    expectPotSettled("S8a", potId(potDeployer, "seq-s8a"));
    expectPotSettled("S8b", potId(potDeployer, "seq-s8b"));
    expectFundersRepaid("S8");
    expectSponsorPaid("S8b", `${platform}.sponsor-1`);
    expectSponsorPaid("S8b", `${platform}.sponsor-2`);
    summaries.push({ scenario: "S8", poxAtStart, recordedA, recordedB, claimsA, claimsB, clockThrough: currentPoxCycle(platform) });
  });
});
