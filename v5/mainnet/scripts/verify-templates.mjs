/**
 * Checks the four contracts whose source hash the registry approves (three pots + sponsor), before a deployment.
 *
 *   npm run verify-templates
 *
 * Anyone can publish an approved source, so the source must name every contract with its full address.
 * With `.stackspots`, a copy has the approved hash but uses the contracts of whoever published it (V5-18).
 * Exits with 1 and lists the problems if a check fails. After an intended change of a template, copy the
 * printed hashes into contracts/init-admin.clar.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const DEPLOYER = "SPS8AB9KESJ0CHR3QFMP1JK3VB40263C5456V3W2";
export const TEMPLATES = ["crowd-fund", "jackpot", "sequential", "stackspot-sponsor"];

/** What Clarity's `contract-hash?` returns for this source */
export const contractHash = (source) => createHash("sha512-256").update(source).digest("hex");

/** Contract names without an address, such as `.stackspots`; comments and strings do not count */
export function relativeNames(source) {
  const code = source.replace(/"(?:[^"\\]|\\.)*"|;[^\n]*/g, (match) => (match[0] === '"' ? '""' : ""));
  return [...new Set([...code.matchAll(/(?<=^|[\s(<{,:])\.[a-zA-Z][\w-]*/g)].map(([name]) => name))];
}

const withAddresses = (source) =>
  source.replace(/"(?:[^"\\]|\\.)*"|;[^\n]*|(?<=^|[\s(<{,:])\.(?=[a-zA-Z])/g, (match) => (match === "." ? `'${DEPLOYER}.` : match));

/** Returns the hash of each template and a list of problems; `root` is the v5/mainnet folder */
export function checkTemplates(root) {
  const read = (path) => readFileSync(join(root, path), "utf8");
  const problems = [];
  const hashes = {};
  const initAdmin = read("contracts/init-admin.clar");
  const plan = read("deployments/default.mainnet-plan.yaml");

  for (const name of TEMPLATES) {
    const published = read(`published/${name}.clar`);
    hashes[name] = contractHash(published);
    if (published.includes("\r")) problems.push(`published/${name}.clar has CRLF line ends`);
    const relative = relativeNames(published);
    if (relative.length) problems.push(`published/${name}.clar uses names without an address: ${relative.join(", ")}`);
    if (withAddresses(read(`contracts/${name}.clar`)) !== published)
      problems.push(`published/${name}.clar is not contracts/${name}.clar with full addresses`);

    const constant = `${name.toUpperCase()}_HASH`.replace("-", "_");
    const pinned = initAdmin.match(new RegExp(`\\(define-constant ${constant} 0x([0-9a-f]{64})\\)`))?.[1];
    if (pinned !== hashes[name]) problems.push(`init-admin.clar: ${constant} is ${pinned ?? "missing"}, expected ${hashes[name]}`);

    const path = plan.match(new RegExp(`contract-name: ${name}\\n(?:(?!- transaction-type)[^\\n]*\\n)*?\\s*path: (\\S+)`))?.[1];
    if (path !== `published/${name}.clar`) problems.push(`the deployment plan publishes ${name} from ${path ?? "nowhere"}, expected published/${name}.clar`);
  }

  // A set published by two accounts would mix registries: the templates name DEPLOYER's contracts
  const senders = [...plan.matchAll(/expected-sender: (\S+)/g)].map(([, sender]) => sender);
  const others = [...new Set(senders.filter((sender) => sender !== DEPLOYER))];
  if (!senders.length || others.length) problems.push(`the deployment plan publishes from ${others.join(", ") || "nowhere"}, expected ${DEPLOYER}`);
  return { hashes, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { hashes, problems } = checkTemplates(fileURLToPath(new URL("..", import.meta.url)));
  for (const [name, hash] of Object.entries(hashes)) console.log(`${name.padEnd(18)} 0x${hash}`);
  for (const problem of problems) console.error(`PROBLEM ${problem}`);
  console.log(problems.length ? "Do not deploy." : "OK: the templates can be approved by hash.");
  process.exit(problems.length ? 1 : 0);
}
