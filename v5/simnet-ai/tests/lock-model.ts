/**
 * Runs the pot contracts with STX that is really unavailable while it is staked.
 *
 * Simnet executes PoX-5 `stake` but does not lock STX, so findings about locked funds cannot show up
 * there. `withStxLock` returns the unchanged pot source except for two substitutions: the stake also
 * moves the STX into `stx-lock-model`, and `stx-account` is answered by that model.
 */
import { Cl } from "@stacks/transactions";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const MODEL = "stx-lock-model";
const STAKE = /\(try! \(contract-call\? '[A-Z0-9]+\.sim-pox-5 stake '[A-Z0-9]+\.fastpool total-treasury-balance (cycles|joiners) burn-block-height none\)\)/g;
const ACCOUNT = /\(stx-account current-contract\)/g;

export function deployLockModel(deployer: string): void {
  simnet.deployContract(MODEL, readFileSync(resolve(`tests/mocks/${MODEL}.clar`), "utf8"), { clarityVersion: 7 }, deployer);
}

export function withStxLock(source: string, deployer: string): string {
  const stakes = source.match(STAKE)?.length ?? 0;
  if (stakes !== 1 || !source.match(ACCOUNT)) throw new Error("lock model: pot source no longer matches, update tests/lock-model.ts");
  return source
    .replace(STAKE, (stake, cycles) => `${stake}\n(try! (contract-call? '${deployer}.${MODEL} lock total-treasury-balance ${cycles}))`)
    .replace(ACCOUNT, `(contract-call? '${deployer}.${MODEL} account current-contract)`);
}

/** Makes the STX of a pot spendable again; fails before its PoX-5 unlock height. */
export function unlockStx(deployer: string, pot: string) {
  return simnet.callPublicFn(`${deployer}.${MODEL}`, "unlock", [Cl.principal(pot)], deployer).result;
}
