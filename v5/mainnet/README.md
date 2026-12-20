# Stackspots v5 — mainnet

Duplicate of `v5/testnet-ai` with mainnet principals. Logic is unchanged (including the V5-01 sponsor drain fix).

| Role | Principal |
|---|---|
| Deployer / platform treasury | `SP14DBTEASD6ZMWPC2AP2DFCPGJP99Q7G1420ER42` |
| SIP-009 nft-trait | `SP2PABAF9FTAJYNFZH93XENAJ8FVY99RRM50D2JG9.nft-trait` |
| PoX-5 | `SP000000000000000000002Q6VF78.pox-5` |
| FastPool signer | `SPMPMA1V6P430M8C91QS1G9XJ95S59JS1TZFZ4Q4.fastpool-max500-signer-manager` |
| sBTC | `SM3VDXK3WZZSA84XXFKAFAF15NNZX32CTSG82JFQ4.sbtc-token` |

`published/` matches `contracts/`. See **DEPLOY.md** for the publish checklist.

Put the deployer mnemonic only in `settings/Mainnet.toml` locally (`settings/*` is gitignored). Do not commit it.
