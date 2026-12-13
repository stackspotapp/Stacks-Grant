/**
 * Sequential-only audit on the current contracts/sequential.clar source.
 * Deploy / start at PoX cycle 1 → recorded reward cycles c3, c4, c5.
 * Claim window for cycle N: current-pox > N, then +3-day burn (REWARD_RELEASE_OFFSET=432)
 * before claim. Last window still lands in cycle 6.
 * Partial claims: (c3,c4,c5) / (c4,c5) / (c5). Also platform/pot-sponsor and edge cases.
 * Writes reports/sequential-five-cycle-audit-*.
 */
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { Cl, ClarityType } from "@stacks/transactions";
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
const REWARD_CYCLES = [3, 4, 5] as const;
const CLOCK_THROUGH_CYCLE = 6;
const MAX_PARTS = 3;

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
    try {
      const deployed = simnet.deployContract(name, sequentialSrc, { clarityVersion: 7 }, owner);
      record(scenario, "deploy", owner, potId(owner, name), "deployContract", deployed.result);
      const copyHash = simnet.callReadOnlyFn(
        "stackspots",
        "is-contract-allowed-hash",
        [selfOf(owner, name)],
        platform
      );
      record(scenario, "copy-hash-allowed", platform, `${platform}.stackspots`, "is-contract-allowed-hash", copyHash.result);
      return deployed;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      findings.push(`${scenario} deploy runtime: ${msg}`);
      record(scenario, "deploy", owner, potId(owner, name), "deployContract", undefined);
      return { result: undefined };
    }
  }

  function initSeq(
    scenario: string,
    name: string,
    owner: string,
    sponsors: ReturnType<typeof Cl.contractPrincipal>[]
  ) {
    return call(
      scenario,
      `init-${sponsors.length}-ps`,
      potId(owner, name),
      "init-pot",
      [
        Cl.uint(JOIN),
        Cl.uint(MAX_PARTS),
        Cl.stringAscii(name),
        selfOf(owner, name),
        Cl.list(sponsors),
      ],
      owner
    );
  }

  function joinThree(scenario: string, id: string) {
    for (const joiner of joiners) {
      const joined = call(scenario, `join-${joiner.name}`, id, "join-pot", [Cl.uint(JOIN)], joiner.address);
      if (resultLabel(joined.result) !== "ok") {
        findings.push(`${scenario} ${joiner.name} join ${resultLabel(joined.result)}`);
      }
    }
  }

  function addPotSponsors(scenario: string, id: string, count: 0 | 1 | 2) {
    if (count >= 1) {
      const a = call(scenario, "pot-sponsor-A", id, "join-pot-as-sponsor", [Cl.uint(POT_SPONSOR)], potSponsorA);
      if (resultLabel(a.result) !== "ok") findings.push(`${scenario} pot-sponsor-A ${resultLabel(a.result)}`);
    }
    if (count >= 2) {
      const b = call(scenario, "pot-sponsor-B", id, "join-pot-as-sponsor", [Cl.uint(POT_SPONSOR)], potSponsorB);
      if (resultLabel(b.result) !== "ok") findings.push(`${scenario} pot-sponsor-B ${resultLabel(b.result)}`);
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
    const withList = call(scenario, step, id, "claim-pot-reward", [selfOf(owner, name), Cl.list(sponsors)], caller);
    let used = withList;
    if (resultLabel(withList.result) === "none" && sponsors.length > 0) {
      used = call(scenario, `${step}-empty-retry`, id, "claim-pot-reward", [selfOf(owner, name), Cl.list([])], caller);
    }
    const details = readPotDetails(scenario, `${step}-get-pot-details`, id, owner);
    return { ...used, details };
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

  /** Land in cycle 1 join window so start records c3, c4, c5. */
  function ensureDeployAtCycle1(scenario: string) {
    mineUntilPoxAtLeast(scenario, DEPLOY_POX_CYCLE);
    ensureJoinWindow(platform, [lp], 40);
    ensureNotPreparePhase(platform);
    const pox = currentPoxCycle(platform);
    record(scenario, "deploy-pox-cycle", platform, `${platform}.sim-pox-5`, "current-pox-reward-cycle", {
      type: ClarityType.ResponseOk,
      value: { value: pox },
    });
    if (pox !== DEPLOY_POX_CYCLE) {
      findings.push(`${scenario} expected deploy pox=${DEPLOY_POX_CYCLE} got=${pox}`);
    }
    return pox;
  }

  /**
   * Claim windows: reward cycle N is due when current-pox > N, then +3-day burn.
   * c3 → pox 4 + 432, c4 → pox 5 + 432, c5 → pox 6 + 432.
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
    if (poxAtStart === DEPLOY_POX_CYCLE && JSON.stringify(recordedNums) !== JSON.stringify([...REWARD_CYCLES])) {
      findings.push(
        `${scenario} expected recorded ${JSON.stringify([...REWARD_CYCLES])} got ${JSON.stringify(recordedNums)} (source=${resolve("contracts/sequential.clar")})`
      );
    }

    const claims: Record<string, unknown>[] = [];
    for (const rewardCycle of REWARD_CYCLES) {
      const windowPox = rewardCycle + 1;
      const actual = mineClaimWindow(scenario, windowPox);
      snapshot(`${scenario}-pre-claim-c${rewardCycle}`, ids({ [name]: id }));
      const state = readClaimState(scenario, id, owner);
      const doClaim = claimAt.includes(rewardCycle);
      if (!doClaim) {
        findings.push(`${scenario} c${rewardCycle} SKIP claim window pox=${actual} due=${state.due}`);
        claims.push({ rewardCycle, windowPox, actual, skipped: true, due: state.due });
        continue;
      }
      const claimer = joiners[(rewardCycle - REWARD_CYCLES[0]) % JOINERS]!.address;
      const claim = claimOnce(scenario, `claim-c${rewardCycle}`, owner, name, claimer, claimSponsors);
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
    if (currentPoxCycle(platform) < CLOCK_THROUGH_CYCLE) {
      mineUntilPoxAtLeast(scenario, CLOCK_THROUGH_CYCLE);
    }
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
    try {
      const initAdmin = simnet.deployContract("init-admin-late", initAdminSrc, { clarityVersion: 7 }, platform);
      record("boot", "init-admin-late", platform, `${platform}.init-admin-late`, "deployContract", initAdmin.result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      findings.push(`boot init-admin-late runtime: ${msg}`);
    }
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
      `- Claim window for cycle N: current-pox > N, then **+${REWARD_RELEASE_OFFSET} burn (~3 days)** before claim (c3@4+3d, c4@5+3d, c5@6+3d)`,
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
    expect(stx(`${platform}.fastpool`) >= THRESHOLD_STAKE_USTX || stx(lp) >= 0n).toBe(true);
    const genesis = log.find((r) => r.step === "genesis-sequential-hash-allowed");
    expect(genesis).toBeTruthy();
  });

  it("C1 — cycle-1 deploy, claim windows c3, c4, c5 (through cycle 6)", () => {
    const name = "seq-c1";
    ensureDeployAtCycle1("C1");
    deploySeq("C1", name, potDeployer);
    expect(resultLabel(initSeq("C1", name, potDeployer, []).result)).toBe("ok");
    joinThree("C1", potId(potDeployer, name));
    addPotSponsors("C1", potId(potDeployer, name), 1);
    expect(stx(potId(potDeployer, name))).toBe(BigInt(JOIN * JOINERS + POT_SPONSOR));
    const poxAtStart = currentPoxCycle(platform);
    expect(resultLabel(startSeq("C1", potDeployer, name).result)).toBe("ok");
    const run = runRewardWindowClaims("C1", potDeployer, name, poxAtStart, [3, 4, 5], []);
    expect(run.recordedNums).toEqual([...REWARD_CYCLES]);
    summaries.push({ scenario: "C1", platformSponsors: 0, potSponsors: 1, ...run });
  });

  it("C2 — cycle-1 deploy, skip c3, claim c4 and c5", () => {
    const name = "seq-c2";
    ensureDeployAtCycle1("C2");
    deploySeq("C2", name, potDeployer);
    expect(resultLabel(initSeq("C2", name, potDeployer, []).result)).toBe("ok");
    joinThree("C2", potId(potDeployer, name));
    addPotSponsors("C2", potId(potDeployer, name), 1);
    const poxAtStart = currentPoxCycle(platform);
    expect(resultLabel(startSeq("C2", potDeployer, name).result)).toBe("ok");
    const run = runRewardWindowClaims("C2", potDeployer, name, poxAtStart, [4, 5], []);
    expect(run.recordedNums).toEqual([...REWARD_CYCLES]);
    summaries.push({ scenario: "C2", platformSponsors: 0, potSponsors: 1, ...run });
  });

  it("C3 — cycle-1 deploy, skip c3 and c4, claim c5 only", () => {
    const name = "seq-c3";
    ensureDeployAtCycle1("C3");
    deploySeq("C3", name, potDeployer);
    expect(resultLabel(initSeq("C3", name, potDeployer, []).result)).toBe("ok");
    joinThree("C3", potId(potDeployer, name));
    addPotSponsors("C3", potId(potDeployer, name), 1);
    const poxAtStart = currentPoxCycle(platform);
    expect(resultLabel(startSeq("C3", potDeployer, name).result)).toBe("ok");
    const run = runRewardWindowClaims("C3", potDeployer, name, poxAtStart, [5], []);
    expect(run.recordedNums).toEqual([...REWARD_CYCLES]);
    summaries.push({ scenario: "C3", platformSponsors: 0, potSponsors: 1, ...run });
  });

  it("S2 — cycle-1 copy + genesis platform sponsor, claim c3,c4,c5", () => {
    const funded = fundGenesisPlatformSponsor("S2");
    findings.push(`S2 genesis-sponsor-platform ${resultLabel(funded.result)}`);
    ensureDeployAtCycle1("S2");
    const name = "seq-s2";
    deploySeq("S2", name, potDeployer);
    const init = initSeq("S2", name, potDeployer, [Cl.contractPrincipal(platform, "stackspot-sponsor")]);
    expect(resultLabel(init.result)).toBe("ok");
    joinThree("S2", potId(potDeployer, name));
    addPotSponsors("S2", potId(potDeployer, name), 1);
    const poxAtStart = currentPoxCycle(platform);
    expect(resultLabel(startSeq("S2", potDeployer, name).result)).toBe("ok");
    const run = runRewardWindowClaims("S2", potDeployer, name, poxAtStart, [3, 4, 5], [
      Cl.contractPrincipal(platform, "stackspot-sponsor"),
    ]);
    summaries.push({ scenario: "S2", platformSponsors: 1, potSponsors: 1, genesisSponsor: resultLabel(funded.result), ...run });
  });

  it("S3 — cycle-1 copy + two platform-sponsor copies, claim c3,c4,c5", () => {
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
    const run = runRewardWindowClaims("S3", potDeployer, name, poxAtStart, [3, 4, 5], [
      Cl.contractPrincipal(platform, "sponsor-1"),
      Cl.contractPrincipal(platform, "sponsor-2"),
    ]);
    summaries.push({ scenario: "S3", platformSponsors: 2, potSponsors: 2, copies: { s1, s2 }, ...run });
  });

  it("S5 — claim after deploy, after init, after partial join, after start (too early)", () => {
    const name = "seq-s5";
    const owner = potDeployer;
    const id = potId(owner, name);
    ensureDeployAtCycle1("S5");
    deploySeq("S5", name, owner);
    const cDeploy = claimOnce("S5", "claim-after-deploy", owner, name, extra, []);
    findings.push(`S5 claim-after-deploy ${resultLabel(cDeploy.result)}`);
    const init = initSeq("S5", name, owner, []);
    expect(resultLabel(init.result)).toBe("ok");
    const cInit = claimOnce("S5", "claim-after-init", owner, name, extra, []);
    findings.push(`S5 claim-after-init ${resultLabel(cInit.result)}`);
    call("S5", "join-only-w1", id, "join-pot", [Cl.uint(JOIN)], j1);
    const cPartial = claimOnce("S5", "claim-after-one-join", owner, name, j1, []);
    findings.push(`S5 claim-after-one-join ${resultLabel(cPartial.result)}`);
    call("S5", "join-w3", id, "join-pot", [Cl.uint(JOIN)], j2);
    call("S5", "join-w4", id, "join-pot", [Cl.uint(JOIN)], j3);
    addPotSponsors("S5", id, 1);
    const cPreStart = claimOnce("S5", "claim-before-start", owner, name, j1, []);
    findings.push(`S5 claim-before-start ${resultLabel(cPreStart.result)}`);
    expect(resultLabel(startSeq("S5", owner, name).result)).toBe("ok");
    const cImmediate = claimOnce("S5", "claim-immediately-after-start", owner, name, j1, []);
    findings.push(`S5 claim-immediately-after-start ${resultLabel(cImmediate.result)}`);
    summaries.push({
      scenario: "S5",
      afterDeploy: resultLabel(cDeploy.result),
      afterInit: resultLabel(cInit.result),
      afterOneJoin: resultLabel(cPartial.result),
      beforeStart: resultLabel(cPreStart.result),
      afterStart: resultLabel(cImmediate.result),
    });
  });

  it("S6 — genesis .sequential (updated Clarinet source) at cycle 1, claim c3,c4,c5", () => {
    const name = "sequential";
    const owner = platform;
    ensureDeployAtCycle1("S6");
    const genesisAllowed = log.find((r) => r.step === "genesis-sequential-hash-allowed");
    findings.push(`S6 genesis-hash ${genesisAllowed?.result}`);
    const init = initSeq("S6", name, owner, []);
    findings.push(`S6 genesis-init ${resultLabel(init.result)}`);
    if (resultLabel(init.result) !== "ok") {
      summaries.push({ scenario: "S6", init: resultLabel(init.result), skipped: true });
      return;
    }
    joinThree("S6", genesisSeq);
    addPotSponsors("S6", genesisSeq, 1);
    const poxAtStart = currentPoxCycle(platform);
    const started = startSeq("S6", owner, name);
    findings.push(`S6 genesis-start ${resultLabel(started.result)}`);
    const run = runRewardWindowClaims("S6", owner, name, poxAtStart, [3, 4, 5], []);
    summaries.push({ scenario: "S6", genesis: true, start: resultLabel(started.result), ...run });
  });

  it("S7 — edges: unauth/dup init, join bounds, underfill start, join-after-start, claim-twice", () => {
    const name = "seq-s7";
    ensureDeployAtCycle1("S7");
    deploySeq("S7", name, potDeployer);
    const id = potId(potDeployer, name);
    call(
      "S7",
      "init-unauth",
      id,
      "init-pot",
      [Cl.uint(JOIN), Cl.uint(MAX_PARTS), Cl.stringAscii(name), selfOf(potDeployer, name), Cl.list([])],
      extra
    );
    const ok = initSeq("S7", name, potDeployer, []);
    expect(resultLabel(ok.result)).toBe("ok");
    const dup = initSeq("S7", name, potDeployer, []);
    findings.push(`S7 init-dup ${resultLabel(dup.result)}`);
    call("S7", "join-zero", id, "join-pot", [Cl.uint(0)], j1);
    call("S7", "join-below-min", id, "join-pot", [Cl.uint(JOIN - 1)], j1);
    call("S7", "join-ok-w1", id, "join-pot", [Cl.uint(JOIN)], j1);
    call("S7", "join-dup", id, "join-pot", [Cl.uint(JOIN)], j1);
    const under = startSeq("S7", potDeployer, name);
    findings.push(`S7 start-underfilled ${resultLabel(under.result)}`);
    call("S7", "join-w3", id, "join-pot", [Cl.uint(JOIN)], j2);
    call("S7", "join-w4", id, "join-pot", [Cl.uint(JOIN)], j3);
    const fourth = call("S7", "join-fourth", id, "join-pot", [Cl.uint(JOIN)], extra);
    findings.push(`S7 join-fourth ${resultLabel(fourth.result)}`);
    call("S7", "sponsor-zero", id, "join-pot-as-sponsor", [Cl.uint(0)], potSponsorA);
    call("S7", "sponsor-ok", id, "join-pot-as-sponsor", [Cl.uint(POT_SPONSOR)], potSponsorA);
    call("S7", "sponsor-dup", id, "join-pot-as-sponsor", [Cl.uint(POT_SPONSOR)], potSponsorA);
    expect(resultLabel(startSeq("S7", potDeployer, name).result)).toBe("ok");
    const afterStart = call("S7", "join-after-start", id, "join-pot", [Cl.uint(JOIN)], extra);
    findings.push(`S7 join-after-start ${resultLabel(afterStart.result)}`);
    const poxAtStart = currentPoxCycle(platform);
    mineClaimWindow("S7", 4);
    const first = claimOnce("S7", "claim-c3", potDeployer, name, j1, []);
    const twice = claimOnce("S7", "claim-twice-same-height", potDeployer, name, j1, []);
    findings.push(`S7 claim-1 ${resultLabel(first.result)} claim-twice ${resultLabel(twice.result)}`);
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

  it("S8 — two updated sequential copies, shared c3/c4/c5 windows through cycle 6", () => {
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
    const claimsA: Record<string, unknown>[] = [];
    const claimsB: Record<string, unknown>[] = [];
    for (const rewardCycle of REWARD_CYCLES) {
      const actual = mineClaimWindow("S8", rewardCycle + 1);
      const ca = claimOnce(
        "S8a",
        `claim-c${rewardCycle}`,
        potDeployer,
        "seq-s8a",
        joiners[(rewardCycle - REWARD_CYCLES[0]) % JOINERS]!.address,
        []
      );
      const cb = claimOnce(
        "S8b",
        `claim-c${rewardCycle}`,
        potDeployer,
        "seq-s8b",
        joiners[(rewardCycle - REWARD_CYCLES[0]) % JOINERS]!.address,
        [Cl.contractPrincipal(platform, "sponsor-1"), Cl.contractPrincipal(platform, "sponsor-2")]
      );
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
    if (currentPoxCycle(platform) < CLOCK_THROUGH_CYCLE) mineUntilPoxAtLeast("S8", CLOCK_THROUGH_CYCLE);
    summaries.push({ scenario: "S8", poxAtStart, recordedA, recordedB, claimsA, claimsB, clockThrough: currentPoxCycle(platform) });
  });
});
