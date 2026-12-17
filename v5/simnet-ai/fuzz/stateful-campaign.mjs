// Stateful Rendezvous/fast-check campaign for the v5 findings (see v5/security-review.md).
//
// The `rv` CLI cannot reach sponsor payouts or started pots: PoX-5 and the signer
// manager must be activated first, and only a pot contract may call
// claim-sponsor-reward. This campaign does that setup once per run, then executes
// a random sequence of actions and checks EVERY invariant after EVERY action.
//
//   node fuzz/stateful-campaign.mjs [--seed=N] [--runs=N] [--actions=N] [--strict]
//
// Must hold (exit 1 if violated), V5-01 fix:
//   - stackspot-sponsor invariant-* read-only functions
//   - independent ledger: sBTC the sponsor sent to each pot <= that pot's rule score
//   - a wallet can never call claim-sponsor-reward successfully
// Expected to fail on the current pots (reported as finding evidence; --strict fails):
//   - pot invariant-started-pot-never-cancelled  (V5-03)
//   - pot invariant-unjoined-pot-never-cancelled (V5-05)
import { initSimnet } from "@stacks/clarinet-sdk";
import { Cl, ClarityType, cvToString } from "@stacks/transactions";
import fc from "fast-check";
import { readFileSync } from "node:fs";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? "true"];
  })
);
const SEED = Number(args.seed ?? 4);
const RUNS = Number(args.runs ?? 5);
const ACTIONS = Number(args.actions ?? 60);
const STRICT = args.strict === "true";

const STX = 1_000_000;
// One rule (pot STX balance >= 10 uSTX, 300 sats), so the most a pot can earn from
// the sponsor is exactly MAX_SCORE and the ledger check does not depend on V5-08.
const MAX_SCORE = 300n;
const RULES = Cl.list([
  Cl.tuple({ label: Cl.stringAscii("rule-0"), state: Cl.bool(true), required: Cl.uint(10), score: Cl.uint(MAX_SCORE) }),
]);

const src = (n) => readFileSync(new URL(`../contracts/${n}.clar`, import.meta.url), "utf8");
const isOk = (r) => r.type === ClarityType.ResponseOk || r.type === "ok";
const isTrue = (r) => r.type === ClarityType.BoolTrue || r.type === "true" || r.value === true;

let simnet;
let P;
const stats = {};
const tally = (name, ok) => {
  stats[name] ??= { ok: 0, err: 0 };
  stats[name][ok ? "ok" : "err"]++;
};
const findingEvidence = new Map();
const missing = new Set();

async function setup() {
  simnet = await initSimnet(new URL("../Clarinet.toml", import.meta.url).pathname, true);
  globalThis.simnet = simnet;
  P ??= await import("../tests/activate-protocol.ts");
  const acc = simnet.getAccounts();
  const w = (n) => acc.get(`wallet_${n}`);
  const env = {
    deployer: simnet.deployer,
    attacker: w(8),
    callers: [w(1), w(3), w(5), w(6), w(8), simnet.deployer],
    sponsor: `${simnet.deployer}.stackspot-sponsor`,
  };
  const call = (c, f, a, s) => simnet.callPublicFn(c, f, a, s);
  const must = (r, what) => {
    if (!isOk(r.result)) throw new Error(`setup ${what}: ${cvToString(r.result)}`);
  };

  P.activateStakingStack(env.deployer, []);
  simnet.transferSTX(1_000_000 * STX, `${env.deployer}.fastpool`, w(7));
  P.fundAndStakeFastpoolThreshold(env.deployer, w(7));
  P.ensureJoinWindow(env.deployer, [], 40);

  // Genesis sponsor template (allowlisted by init-admin), funded by the deployer
  must(call(env.sponsor, "sponsor-platform",
    [Cl.uint(5000 * STX), Cl.uint(10), Cl.stringAscii("logo"), Cl.stringAscii("fuzz"), RULES], env.deployer),
    "sponsor-platform");

  const sponsorCv = Cl.contractPrincipal(env.deployer, "stackspot-sponsor");
  const deploy = (kind, name, owner, initArgs) => {
    simnet.deployContract(name, src(kind), { clarityVersion: 7 }, owner);
    must(call(`${owner}.${name}`, "init-pot", initArgs, owner), `init ${name}`);
    return `${owner}.${name}`;
  };
  const self = (id) => Cl.contractPrincipal(...id.split("."));
  // Honest jackpot with two joiners; attacker crowd-fund paying itself (V5-01 setup)
  const honest = deploy("jackpot", "honest", w(2),
    [Cl.uint(1), Cl.uint(100 * STX), Cl.uint(2), Cl.stringAscii("honest"), self(`${w(2)}.honest`), Cl.list([sponsorCv])]);
  const evil = deploy("crowd-fund", "evil", env.attacker,
    [Cl.uint(1), Cl.uint(100 * STX), Cl.uint(1), Cl.stringAscii("evil"), Cl.principal(env.attacker), self(`${env.attacker}.evil`), Cl.list([sponsorCv])]);
  // A third pot that nobody joins, for V5-05
  const idle = deploy("crowd-fund", "idle", w(4),
    [Cl.uint(1), Cl.uint(100 * STX), Cl.uint(2), Cl.stringAscii("idle"), Cl.principal(w(4)), self(`${w(4)}.idle`), Cl.list([])]);
  // A started pot that the opening sequence does not claim, for V5-03
  const late = deploy("crowd-fund", "late", w(5),
    [Cl.uint(1), Cl.uint(100 * STX), Cl.uint(1), Cl.stringAscii("late"), Cl.principal(w(5)), self(`${w(5)}.late`), Cl.list([])]);
  must(call(late, "join-pot", [Cl.uint(100 * STX)], w(6)), "join");
  must(call(honest, "join-pot", [Cl.uint(100 * STX)], w(1)), "join");
  must(call(honest, "join-pot", [Cl.uint(100 * STX)], w(3)), "join");
  must(call(evil, "join-pot", [Cl.uint(100 * STX)], env.attacker), "join");
  P.ensureJoinWindow(env.deployer, [], 40);
  must(call(honest, "start-pot", [self(honest)], w(2)), "start honest");
  must(call(evil, "start-pot", [self(evil)], env.attacker), "start evil");
  must(call(late, "start-pot", [self(late)], w(5)), "start late");
  const release = Math.max(P.potRewardRelease(honest, w(2)), P.potRewardRelease(evil, env.attacker));
  P.mineUntilBurnHeight(env.deployer, release + 1, []);
  // Reward pool the sponsor would have accrued (sBTC deposit role = deployer)
  must(call("sbtc-token", "protocol-mint", [Cl.uint(200_000), Cl.principal(env.sponsor), Cl.bufferFromHex("01")], env.deployer), "seed sponsor");

  env.pots = [honest, evil, idle, late];
  env.sponsorCv = sponsorCv;
  env.self = self;
  env.sentBySponsor = 0n;
  env.sentToPot = {};
  return env;
}

// --- actions -----------------------------------------------------------------
const actionArb = fc.oneof(
  { weight: 5, arbitrary: fc.record({ kind: fc.constant("claim"), pot: fc.nat(3), caller: fc.nat(5), withSponsor: fc.boolean() }) },
  { weight: 2, arbitrary: fc.record({ kind: fc.constant("donate"), pot: fc.nat(3), amount: fc.integer({ min: 1, max: 1000 }) }) },
  { weight: 2, arbitrary: fc.record({ kind: fc.constant("fundSponsor"), sats: fc.integer({ min: 1, max: 50_000 }) }) },
  { weight: 2, arbitrary: fc.record({ kind: fc.constant("mine"), blocks: fc.integer({ min: 1, max: 600 }) }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant("directSponsorClaim"), pot: fc.nat(3), caller: fc.nat(5), ticket: fc.nat(4) }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant("cancel"), pot: fc.nat(3), caller: fc.nat(5) }) },
);

// A runtime abort (unwrap-panic, underflow) rolls the transaction back; simnet throws
// instead of returning a receipt. Record it as an aborted, state-free action.
function pub(contract, fn, fnArgs, sender) {
  try {
    return simnet.callPublicFn(contract, fn, fnArgs, sender);
  } catch (e) {
    return { result: { type: "abort" }, events: [], abort: String(e.message ?? e).split("\n")[0] };
  }
}

function apply(env, a) {
  const pot = env.pots[a.pot];
  const caller = env.callers[a.caller ?? 0];
  let r;
  switch (a.kind) {
    case "claim":
      r = pub(pot, "claim-pot-reward",
        [env.self(pot), Cl.list(a.withSponsor && a.pot < 2 ? [env.sponsorCv] : [])], caller);
      break;
    case "donate":
      r = simnet.transferSTX(a.amount, pot, caller);
      break;
    case "fundSponsor":
      r = pub("sbtc-token", "protocol-mint",
        [Cl.uint(a.sats), Cl.principal(env.sponsor), Cl.bufferFromHex("01")], env.deployer);
      break;
    case "mine":
      simnet.mineEmptyBurnBlocks(a.blocks);
      tally("mine", true);
      return;
    case "directSponsorClaim":
      r = pub(env.sponsor, "claim-sponsor-reward", [env.self(pot), Cl.uint(a.ticket)], caller);
      if (isOk(r.result)) throw new Error(`wallet ${caller} claimed sponsor ticket ${a.ticket} directly`);
      break;
    case "cancel":
      r = pub(pot, "cancel-pot", [env.self(pot)], caller);
      break;
  }
  const label = `${a.kind}${a.kind === "claim" ? (a.withSponsor && a.pot < 2 ? "+sponsor" : "") : ""}`;
  if (r.abort) tally(`${label} (runtime abort)`, false);
  else tally(label, r.result ? isOk(r.result) : true);
  // Independent ledger: every sBTC transfer out of the sponsor contract
  for (const e of r.events ?? []) {
    if (e.event === "ft_transfer_event" && e.data?.sender === env.sponsor) {
      const amount = BigInt(e.data.amount);
      env.sentBySponsor += amount;
      env.sentToPot[e.data.recipient] = (env.sentToPot[e.data.recipient] ?? 0n) + amount;
    }
  }
}

function checkInvariants(env, step, a) {
  const ro = (c, f) => simnet.callReadOnlyFn(c, f, [], env.deployer).result;
  for (const inv of [
    "invariant-paid-within-entitlement",
    "invariant-ticket-paid-within-entitlement",
    "invariant-one-ticket-per-pot",
    "invariant-sbtc-backs-pulled-rewards",
  ]) {
    let res;
    try { res = ro(env.sponsor, inv); } catch { missing.add(inv); continue; } // pre-fix sponsor has none
    if (!isTrue(res)) throw new Error(`step ${step} ${JSON.stringify(a)}: stackspot-sponsor.${inv} is false`);
  }
  for (const [pot, sent] of Object.entries(env.sentToPot)) {
    if (sent > MAX_SCORE) {
      throw new Error(`step ${step} ${JSON.stringify(a)}: sponsor sent ${sent} sats to ${pot}, more than its ${MAX_SCORE}-sat score (V5-01 drain)`);
    }
  }
  for (const pot of env.pots) {
    for (const inv of ["invariant-started-pot-never-cancelled", "invariant-unjoined-pot-never-cancelled"]) {
      if (!isTrue(ro(pot, inv))) {
        const key = `${pot.split(".")[1]}.${inv}`;
        if (!findingEvidence.has(key)) findingEvidence.set(key, { step, action: a });
        if (STRICT) throw new Error(`step ${step} ${JSON.stringify(a)}: ${key} is false`);
      }
    }
  }
}

let run = 0;
const t0 = Date.now();
try {
  await fc.assert(
    fc.asyncProperty(fc.array(actionArb, { minLength: ACTIONS, maxLength: ACTIONS }), async (actions) => {
      run++;
      const env = await setup();
      // Always open with one claim per sponsored pot so the drain path is exercised
      const seq = [
        { kind: "claim", pot: 0, caller: 0, withSponsor: true },
        { kind: "claim", pot: 1, caller: 4, withSponsor: true },
        ...actions,
      ];
      seq.forEach((a, i) => {
        apply(env, a);
        checkInvariants(env, i, a);
      });
      console.log(`run ${run}: ${seq.length} actions, sponsor sent ${env.sentBySponsor} sats to pots, burn ${simnet.burnBlockHeight}`);
    }),
    { seed: SEED, numRuns: RUNS, endOnFailure: true, verbose: 1 }
  );
} catch (e) {
  const msg = String(e.message ?? e);
  const cause = e.cause?.message ?? (msg.match(/Got (?:error|thrown)[^\n]*\n?[^\n]*/)?.[0] ?? "");
  console.error(`\nPROPERTY FAILED: ${cause.trim()}`);
  console.error(msg.split("\n").filter((l) => /seed|path|Counterexample/.test(l)).map((l) => l.slice(0, 300)).join("\n"));
  process.exitCode = 1;
}

console.log(`\nseed=${SEED} runs=${RUNS} actions/run=${ACTIONS} time=${((Date.now() - t0) / 1000).toFixed(0)}s`);
console.log("action outcomes:");
for (const [k, v] of Object.entries(stats).sort()) console.log(`  ${k.padEnd(22)} ok ${String(v.ok).padStart(4)}  err ${String(v.err).padStart(4)}`);
const sponsorClaims = stats["claim+sponsor"]?.ok ?? 0;
if (sponsorClaims < 2) {
  console.error("UNCHECKED: fewer than 2 successful claims with a sponsor ticket; the drain path was not exercised");
  process.exitCode = 1;
}
if (missing.size) console.log(`\nskipped (not defined in this sponsor version): ${[...missing].join(", ")}`);
console.log("\nfinding evidence (pot invariants that the current code violates):");
if (findingEvidence.size === 0) console.log("  none observed in this campaign");
for (const [k, v] of findingEvidence) console.log(`  ${k}: first at step ${v.step} after ${JSON.stringify(v.action)}`);
console.log(process.exitCode ? "\nFAILED" : "\nOK: sponsor invariants held after every action");
