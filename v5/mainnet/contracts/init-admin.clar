;; title: init-admin
;; version: 1.0.0
;; summary: One-shot allowlist of pot template contract hashes
;; description: Call after stackspots + pot templates are deployed.

(define-constant ERR_UNAUTHORIZED (err u1101))
(define-constant admin tx-sender)
(define-constant ERR_ALREADY_INITIALIZED (err u1413))
(define-constant ERR_WRONG_TEMPLATE (err u1416))

;; Hashes of the files in published/. An approval covers every contract with the same source, whoever
;; published it. So only sources that name all contracts with full addresses may be approved: with
;; `.stackspots`, a copy would use the contracts of its own publisher (V5-18).
;; `npm run verify-templates` prints the values and checks the files.
(define-constant CROWD_FUND_HASH 0xf2449d340e4210f118dcbc31b7db5f8d05005c7c342ca75bc4ef6aecadd3d063)
(define-constant JACKPOT_HASH 0x98b3dc16f23733e35bf43f05b728116b3cbc7226804dd348b90abc76260155ff)
(define-constant SEQUENTIAL_HASH 0x85233e73d654a5f86d3b91eff9d7ec670802d590c74fc6f98345fcf3a41a2694)
(define-constant STACKSPOT_SPONSOR_HASH 0x4f2e1b13cf5840ff0fc14bf687a6aa7f5b1813858588163525d5281fe5ec1efe)

(define-data-var initialized bool false)

(define-read-only (has-hash (template principal) (hash (buff 32)))
  (is-eq (contract-hash? template) (ok hash))
)

(define-public (update-contract-hash)
  (begin
    (asserts! (is-eq tx-sender admin) ERR_UNAUTHORIZED)
    (asserts! (not (var-get initialized)) ERR_ALREADY_INITIALIZED)
    ;; All or nothing: approve nothing if one template is not the file in published/
    (asserts! (has-hash .crowd-fund CROWD_FUND_HASH) ERR_WRONG_TEMPLATE)
    (asserts! (has-hash .jackpot JACKPOT_HASH) ERR_WRONG_TEMPLATE)
    (asserts! (has-hash .sequential SEQUENTIAL_HASH) ERR_WRONG_TEMPLATE)
    (asserts! (has-hash .stackspot-sponsor STACKSPOT_SPONSOR_HASH) ERR_WRONG_TEMPLATE)
    ;; Allow jackpot, crowd-fund, and sequential pot templates
    (try! (contract-call? .stackspots set-pot-contract-hash .jackpot true))
    (try! (contract-call? .stackspots set-pot-contract-hash .crowd-fund true))
    (try! (contract-call? .stackspots set-pot-contract-hash .sequential true))
    ;; Call the sponsor template so Clarinet orders this contract after it; the sponsor
    ;; principal alone is not a dependency, and init-admin then ran before the sponsor
    ;; existed in the simnet plan and allowlisted nothing.
    (unwrap! (contract-call? .stackspot-sponsor get-total-rule-score) ERR_UNAUTHORIZED)
    (try! (contract-call? .stackspots update-platform-sponsor-contract .stackspot-sponsor true))
    (var-set initialized true)
    (ok true)
  )
)

(update-contract-hash)
