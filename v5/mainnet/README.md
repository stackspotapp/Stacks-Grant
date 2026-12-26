# Stackspots v5 — mainnet

Duplicate of `v5/testnet-ai` with mainnet principals. Logic is unchanged (including the V5-01 sponsor drain fix).

| Role | Principal |
|---|---|
| Deployer (publishes contracts) | `SPS8AB9KESJ0CHR3QFMP1JK3VB40263C5456V3W2` |
| Platform treasury (`stackspots` `PLATFORM_TREASURY`) | `SM2X6FPWK6746NDDAS21DVS17KQWWNFEK05V8SP20` |
| SIP-009 nft-trait (`impl-trait`) | `SP2PABAF9FTAJYNFZH93XENAJ8FVY99RRM50D2JG9.nft-trait.nft-trait` |
| PoX-5 | `SP000000000000000000002Q6VF78.pox-5` |
| FastPool signer | `SPMPMA1V6P430M8C91QS1G9XJ95S59JS1TZFZ4Q4.fastpool-max500-signer-manager` |
| sBTC | `SM3VDXK3WZZSA84XXFKAFAF15NNZX32CTSG82JFQ4.sbtc-token` |

These are the only hardcoded mainnet principals in `contracts/`. Pots do not hardcode the treasury; they call `.stackspots get-platform-treasury`. `published/` is the three pots + sponsor with `SPS8….` FQNs for same-deployer calls (Clarinet `check` uses relative principals in `contracts/`). Only the files in `published/` are deployed and approved by hash; `npm run verify-templates` checks them. See **DEPLOY.md** for the publish checklist.

Put the deployer mnemonic only in `settings/Mainnet.toml` locally (`settings/*` is gitignored). Do not commit it.
