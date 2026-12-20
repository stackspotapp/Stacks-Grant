/** Print the mainnet STX address for settings/Mainnet.toml. Never prints the mnemonic. */
import { readFileSync } from "node:fs";
import { mnemonicToSeedSync } from "@scure/bip39";
import { HDKey } from "@scure/bip32";
import stacksTx from "@stacks/transactions";
const { getAddressFromPrivateKey } = stacksTx;

const toml = readFileSync(new URL("../settings/Mainnet.toml", import.meta.url), "utf8");
const mnemonic = toml.match(/mnemonic\s*=\s*"([^"]+)"/)?.[1];
const derivation = toml.match(/derivation\s*=\s*"([^"]+)"/)?.[1] ?? "m/44'/5757'/0'/0/0";
if (!mnemonic || mnemonic.includes("<YOUR")) {
  console.error("Paste the deployer mnemonic into settings/Mainnet.toml, then re-run.");
  console.error("Expected address SP14DBTEASD6ZMWPC2AP2DFCPGJP99Q7G1420ER42");
  process.exit(1);
}
const seed = mnemonicToSeedSync(mnemonic);
const key = HDKey.fromMasterSeed(seed).derive(derivation);
if (!key.privateKey) {
  console.error("derivation produced no private key");
  process.exit(1);
}
const hex = Buffer.from(key.privateKey).toString("hex") + "01";
const addr = getAddressFromPrivateKey(hex, "mainnet");
const expected = "SP14DBTEASD6ZMWPC2AP2DFCPGJP99Q7G1420ER42";
console.log(`derivation ${derivation}`);
console.log(`address    ${addr}`);
console.log(addr === expected ? "MATCH expected deployer" : `MISMATCH expected ${expected}`);
process.exit(addr === expected ? 0 : 2);
