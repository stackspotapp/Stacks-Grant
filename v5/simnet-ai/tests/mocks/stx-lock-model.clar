;; Test-only model of the PoX-5 STX lock. Simnet runs `stake` but leaves the STX spendable, so a pot
;; under test moves its stake here and reads its account state from here (see tests/lock-model.ts).

(define-constant ERR_NOT_HELD (err u9101))
(define-constant ERR_STILL_LOCKED (err u9102))

(define-map stakes principal {amount: uint, unlock-height: uint})

(define-public (lock (amount uint) (cycles uint))
  (let ((current-cycle (contract-call? .sim-pox-5 current-pox-reward-cycle)))
    (try! (stx-transfer? amount tx-sender current-contract))
    (map-set stakes tx-sender {
      amount: amount,
      unlock-height: (contract-call? .sim-pox-5 reward-cycle-to-burn-height (+ current-cycle u1 cycles)),
    })
    (ok true)
  )
)

;; On chain the unlock happens by itself; here the test calls it once the height is reached.
(define-public (unlock (staker principal))
  (let ((stake (unwrap! (map-get? stakes staker) ERR_NOT_HELD)))
    (asserts! (>= burn-block-height (get unlock-height stake)) ERR_STILL_LOCKED)
    (map-delete stakes staker)
    (as-contract? ((with-stx (get amount stake))) (try! (stx-transfer? (get amount stake) tx-sender staker)))
  )
)

(define-read-only (account (staker principal))
  (match (map-get? stakes staker)
    stake {locked: (get amount stake), unlock-height: (get unlock-height stake), unlocked: (stx-get-balance staker)}
    {locked: u0, unlock-height: u0, unlocked: (stx-get-balance staker)}
  )
)
