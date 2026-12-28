/**
 * V5-18: the registry approves contracts by the hash of their source, and anyone can publish an approved
 * source. So an approved source must name every contract with its full address; with `.stackspots`, a copy
 * has the approved hash but uses the contracts of whoever published it.
 */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Cl } from "@stacks/transactions";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript without types
import { checkTemplates, contractHash, DEPLOYER, relativeNames, TEMPLATES as templates } from "../../mainnet/scripts/verify-templates.mjs";

const TEMPLATES: string[] = templates;
const v5 = resolve("..");
const mainnet = join(v5, "mainnet");

describe("sources that can be approved", () => {
  it.each(["mainnet/published", "testnet-ai/contracts", "testnet-ai/published", "simnet-ai/contracts"])(
    "%s names every contract with its full address",
    (folder) => {
      for (const name of TEMPLATES) expect([name, relativeNames(readFileSync(join(v5, folder, `${name}.clar`), "utf8"))]).toEqual([name, []]);
    }
  );

  it("finds names without an address, but not in comments or strings", () => {
    expect(relativeNames(`(contract-call? .stackspots f) (use-trait t .a-trait.t) ;; .comment\n(print ".text") {to: .vrf}`)).toEqual([".stackspots", ".a-trait", ".vrf"]);
  });
});

describe("mainnet deployment files", () => {
  let copy: string;
  beforeEach(() => {
    copy = mkdtempSync(join(tmpdir(), "templates-"));
    for (const folder of ["contracts", "published", "deployments"]) cpSync(join(mainnet, folder), join(copy, folder), { recursive: true });
  });
  afterEach(() => rmSync(copy, { recursive: true }));
  const change = (path: string, from: string, to: string) => {
    const text = readFileSync(join(copy, path), "utf8");
    expect(text).toContain(from);
    writeFileSync(join(copy, path), text.replace(from, to));
  };

  it("plan, published sources and approved hashes belong together", () => {
    expect(checkTemplates(mainnet).problems).toEqual([]);
  });

  it.each([
    ["the plan publishes a source without addresses", "deployments/default.mainnet-plan.yaml", "published/jackpot.clar", "contracts/jackpot.clar", 1],
    ["a published source uses a name without an address", "published/sequential.clar", `'${DEPLOYER}.stackspots`, ".stackspots", 3],
    ["a source changed after its hash was set", "published/crowd-fund.clar", "u5) u100", "u6) u100", 2],
    ["one contract is published by another account", "deployments/default.mainnet-plan.yaml", `expected-sender: ${DEPLOYER}`, "expected-sender: SP000000000000000000002Q6VF78", 1],
    ["contracts/ and published/ differ", "contracts/stackspot-sponsor.clar", "(define-constant", "(define-constant  ", 1],
  ])("reports when %s", (_label, path, from, to, problems) => {
    change(path, from, to);
    expect(checkTemplates(copy).problems).toHaveLength(problems);
  });
});

/**
 * Runs the mainnet files in plan order. Simnet uses testnet addresses: it replaces the boot address in every
 * source, and Clarity cannot split a mainnet address there. adapt() therefore replaces the boot address and
 * the deployer, and the hashes in init-admin are replaced by those of the adapted sources.
 */
describe("init-admin on mainnet", () => {
  const FASTPOOL = "SPMPMA1V6P430M8C91QS1G9XJ95S59JS1TZFZ4Q4";
  const simnetDeployer = simnet.getAccounts().get("deployer")!;
  const [player, publisher] = ["wallet_1", "wallet_2"].map((name) => simnet.getAccounts().get(name)!);
  const registry = `${publisher}.stackspots`;
  const options = { clarityVersion: 7 } as const;
  const planPaths = () =>
    [...readFileSync(join(mainnet, "deployments/default.mainnet-plan.yaml"), "utf8").matchAll(/contract-name: (\S+)[\s\S]*?path: (\S+)/g)].map(([, name, path]) => ({ name, path }));
  const allowed = (name: string, by = publisher) =>
    simnet.callReadOnlyFn(registry, name.includes("sponsor") ? "validate-platform-sponsor-contract" : "is-contract-allowed-hash", [Cl.contractPrincipal(by, name)], by).result;

  const file = (path: string) => readFileSync(join(mainnet, path), "utf8");
  const adapt = (text: string) => text.replaceAll("SP000000000000000000002Q6VF78", "ST000000000000000000002AMW42H").replaceAll(DEPLOYER, publisher);
  const source = (path: string) =>
    path.endsWith("init-admin.clar")
      ? TEMPLATES.reduce((text, name) => {
          const [real, adapted] = [file(`published/${name}.clar`), adapt(file(`published/${name}.clar`))].map((text): string => contractHash(text));
          expect(text).toContain(real);
          return text.replace(real, adapted);
        }, file(path))
      : adapt(file(path));
  const deployMainnet = (pathOf = (_name: string, path: string) => path) => {
    simnet.deployContract("fastpool-max500-signer-manager", readFileSync("contracts/fastpool.clar", "utf8"), options, FASTPOOL);
    for (const { name, path } of planPaths()) simnet.deployContract(name, source(pathOf(name, path)), options, publisher);
  };

  it("approves exactly the four templates of the plan, for every publisher of the same source", () => {
    deployMainnet();
    expect(simnet.getDataVar(`${publisher}.init-admin`, "initialized")).toBeBool(true);
    for (const name of TEMPLATES) expect([name, allowed(name)]).toEqual([name, Cl.bool(true)]);
    simnet.deployContract("my-pot", source("published/jackpot.clar"), options, player);
    simnet.deployContract("changed-pot", source("published/jackpot.clar") + "\n;; changed", options, player);
    expect(allowed("my-pot", player)).toBeBool(true);
    expect(allowed("changed-pot", player)).toBeBool(false);
  });

  it.each(TEMPLATES)("approves nothing if %s is published without addresses", (relative) => {
    deployMainnet((name, path) => (name === relative ? `contracts/${name}.clar` : path));
    expect(simnet.getDataVar(`${publisher}.init-admin`, "initialized")).toBeBool(false);
    for (const name of TEMPLATES) expect([name, allowed(name)]).toEqual([name, Cl.bool(false)]);
    expect(simnet.callPublicFn(`${publisher}.init-admin`, "update-contract-hash", [], publisher).result).toBeErr(Cl.uint(1416));
  });

  it("the script computes the same hash as contract-hash?", () => {
    const text = "(define-read-only (get-one) u1)";
    simnet.deployContract("one", text, options, simnetDeployer);
    simnet.deployContract("hasher", "(define-read-only (hash (c principal)) (contract-hash? c))", options, simnetDeployer);
    const { result } = simnet.callReadOnlyFn(`${simnetDeployer}.hasher`, "hash", [Cl.contractPrincipal(simnetDeployer, "one")], simnetDeployer);
    expect(result).toBeOk(Cl.bufferFromHex(contractHash(text)));
  });
});
