# Deploy v5 to Stacks mainnet

Do **not** commit `settings/Mainnet.toml` (repo gitignore: `**/settings/`).

## Expected principals after publish

Deployer: `SPS8AB9KESJ0CHR3QFMP1JK3VB40263C5456V3W2` (path `m/44'/5757'/0'/0/0`)

Platform treasury (mint fee + sBTC royalty; `stackspots.get-platform-treasury`): `SM2X6FPWK6746NDDAS21DVS17KQWWNFEK05V8SP20`. This is **not** the deployer.

| Contract | FQN |
|---|---|
| stackspot-pots-trait | `…stackspot-pots-trait` |
| stackspot-sponsor-trait | `…stackspot-sponsor-trait` |
| stackspot-vrf | `…stackspot-vrf` |
| stackspots | `…stackspots` |
| stackspot-pre-init-logs | `…stackspot-pre-init-logs` |
| crowd-fund | `…crowd-fund` |
| jackpot | `…jackpot` |
| sequential | `…sequential` |
| stackspot-sponsor | `…stackspot-sponsor` |
| init-admin | `…init-admin` (constructor allowlists the three pots + sponsor, only if their hashes match `published/`) |

External (already on chain, not published): SIP-009 `SP2PABAF9FTAJYNFZH93XENAJ8FVY99RRM50D2JG9.nft-trait.nft-trait`, `SP000000000000000000002Q6VF78.pox-5`, `SPMPMA1V6P430M8C91QS1G9XJ95S59JS1TZFZ4Q4.fastpool-max500-signer-manager`, `SM3VDXK3WZZSA84XXFKAFAF15NNZX32CTSG82JFQ4.sbtc-token`.

## Checklist

1. Put the deployer mnemonic in `settings/Mainnet.toml` (same derivation as above).
2. `npm run verify-deployer` must print `MATCH expected deployer`.
3. Fund **`SPS8AB9KESJ0CHR3QFMP1JK3VB40263C5456V3W2`**. Payload-size fee at `deployment_fee_rate = 10` is about **1.6 STX** across 10 publishes; send **≥ 10 STX** so compute + retries fit. Do not `apply` until funded.
4. Install **Clarinet ≥ 4.2.0** (Clarity 7 / epoch 4.1). `3.x` rejects `epoch = "4.1"`. Then from this directory:

```bash
clarinet --version   # expect 4.2.0+
clarinet check
npm run verify-templates   # must print OK
clarinet deployments apply --no-dashboard -d -p deployments/default.mainnet-plan.yaml
```

**Publish the pots and the sponsor from `published/`, never from `contracts/`** (V5-18). The registry approves the hash of the source, and anyone can publish an approved source. A source with relative names (`.stackspots`) would then use the contracts of whoever published it. The plan has the right paths. Do not run `clarinet deployments generate --mainnet` and do not let `apply` update the plan (`-d` keeps the file): Clarinet would take the paths from `Clarinet.toml`, which are the relative files in `contracts/`.

After any change to a pot or the sponsor: make the same change in `published/`, run `npm run verify-templates` and copy the printed hashes into `contracts/init-admin.clar`.

On epoch 4.1, **new contracts must be Clarity 7**. Do not republish `nft-trait`; `stackspots` and `stackspot-sponsor` `impl-trait` the existing SIP-009 contract.

Clarinet 4.3 may emit one epoch-4.1 batch (traits → stackspots → pots → `init-admin`). Keep `init-admin` last so pot hashes are allowlisted. `.clar` files must be **LF**, not CRLF. Same-deployer calls in `contracts/` use relative principals (`.stackspots`), so that `clarinet check` works without the mainnet deployer; `published/` has the full addresses and is what gets published.

5. Confirm each FQN on Hiro, then check that `init-admin` approved the templates. Its transaction also succeeds when a hash does not match; it then approves nothing. This must print `{"data":"0x03"}` (`true`):

```bash
curl -s "https://api.hiro.so/v2/data_var/SPS8AB9KESJ0CHR3QFMP1JK3VB40263C5456V3W2/init-admin/initialized?proof=0"
```

6. Point the app `network === 'mainnet'` **registry** at `SPS8AB9KESJ0CHR3QFMP1JK3VB40263C5456V3W2.stackspots` and **fee/royalty treasury** at `SM2X6FPWK6746NDDAS21DVS17KQWWNFEK05V8SP20` (do not treat the deployer as treasury).

## Deploying a new version

`SPS8AB9KESJ0CHR3QFMP1JK3VB40263C5456V3W2` already has contracts with all these names (Stacks block 9811426), and a name can be used only once per address. So a new version needs a new deployer:

1. Replace the address in `published/`, in `deployments/default.mainnet-plan.yaml` and in `DEPLOYER` in `scripts/verify-templates.mjs` and `scripts/verify-deployer.mjs`.
2. Run `npm run verify-templates` and copy the printed hashes into `contracts/init-admin.clar`. Run it again; it must print `OK`.
3. Follow the checklist above with the new address.
