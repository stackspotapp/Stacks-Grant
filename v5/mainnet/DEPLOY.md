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
| init-admin | `…init-admin` (constructor allowlists the three pots + sponsor) |

External (already on chain, not published): SIP-009 `SP2PABAF9FTAJYNFZH93XENAJ8FVY99RRM50D2JG9.nft-trait.nft-trait`, `SP000000000000000000002Q6VF78.pox-5`, `SPMPMA1V6P430M8C91QS1G9XJ95S59JS1TZFZ4Q4.fastpool-max500-signer-manager`, `SM3VDXK3WZZSA84XXFKAFAF15NNZX32CTSG82JFQ4.sbtc-token`.

## Checklist

1. Put the deployer mnemonic in `settings/Mainnet.toml` (same derivation as above).
2. `npm run verify-deployer` must print `MATCH expected deployer`.
3. Fund **`SPS8AB9KESJ0CHR3QFMP1JK3VB40263C5456V3W2`**. Hiro currently reports **2 STX** (no prior txs). Payload-size fee at `deployment_fee_rate = 10` is about **1.6 STX** across 10 publishes; send **≥ 10 STX** so compute + retries fit. Do not `apply` until funded.
4. Install **Clarinet ≥ 4.2.0** (Clarity 7 / epoch 4.1). `3.x` rejects `epoch = "4.1"`. Then from this directory:

```bash
clarinet --version   # expect 4.2.0+
clarinet check
clarinet deployments apply --no-dashboard -p deployments/default.mainnet-plan.yaml
```

On epoch 4.1, **new contracts must be Clarity 7**. Do not republish `nft-trait`; `stackspots` and `stackspot-sponsor` `impl-trait` the existing SIP-009 contract.

Clarinet 4.3 may emit one epoch-4.1 batch (traits → stackspots → pots → `init-admin`). Keep `init-admin` last so pot hashes are allowlisted. `.clar` files must be **LF**, not CRLF. Same-deployer calls in `contracts/` use relative principals (`.stackspots`); `published/` keeps mainnet FQNs.

5. Confirm each FQN on Hiro. `init-admin` must succeed or pot hashes are not allowlisted.
6. Point the app `network === 'mainnet'` **registry** at `SPS8AB9KESJ0CHR3QFMP1JK3VB40263C5456V3W2.stackspots` and **fee/royalty treasury** at `SM2X6FPWK6746NDDAS21DVS17KQWWNFEK05V8SP20` (do not treat the deployer as treasury).

Hiro: this deployer has **no prior txs** and **no `stackspots` contract** yet.
