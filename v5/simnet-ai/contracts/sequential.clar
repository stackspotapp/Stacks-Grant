;; title: sequential
;; version: 1.0.0
;; summary: Stackspots Sequential pot (simnet / PoX-5)
;; description: Crowd-fund pot flow. Winners are joiners, one recorded reward
;; cycle each; missed cycles catch up on the next claim.

;; --- TRAITS
  (impl-trait 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-pots-trait.stackspot-pots-trait)
  (use-trait stackspot-pots-trait 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-pots-trait.stackspot-pots-trait)
  (use-trait stackspot-sponsor-trait 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-sponsor-trait.stackspot-sponsor-trait)
;; --------------------------------------------------------------------------------------------

;; CONATANTS
  ;; Errors
    (define-constant err_not_found (err u1001))

    (define-constant err_unauthorized (err u1101))
    (define-constant err_admin_only (err u1102))

    (define-constant err_duplicate_participant (err u1201))
    (define-constant err_duplicate_sponsor (err u1202))
    (define-constant err_invalid_argument_value (err u1203))

    (define-constant err_insufficient_amount (err u1301))
    (define-constant err_insufficient_pot_reward (err u1302))
    (define-constant err_insufficient_reward (err u1303))
    (define-constant err_winner_not_set (err u1305))

    (define-constant err_pot_join_closed (err u1401))
    (define-constant err_pot_claim_not_reached (err u1402))
    (define-constant err_pot_already_started (err u1403))
    (define-constant err_pot_cancelled (err u1404))
    (define-constant err_max_participants_reached (err u1405))
    (define-constant err_max_sponsors_reached (err u1406))
    (define-constant err_pot_join_failed (err u1407))
    (define-constant err_too_early (err u1408))
    (define-constant err_already_init (err u1409))
    (define-constant err_not_initiated (err u1410))
    (define-constant err_pot_session_ended (err u1411))
    (define-constant err_try_again_after_prepare_start (err u1412))
    (define-constant err_sponsors_missing (err u1414))
    (define-constant err_sponsor_not_allowed (err u1415))
  ;; ---

    ;; Fastpool: "A staker tried to claim rewards, but they had none available"
    ;; PoX-5: distribution already computed for this window
      (define-constant FASTPOOL_ERR_NO_CLAIMABLE_REWARDS u1001)
      (define-constant POX5_ERR_DISTRIBUTION_ALREADY_COMPUTED u30)
    ;; PoX-5: reward claims are paused. There is no way to unpause them.
      (define-constant POX5_ERR_REWARDS_PAUSED u53)
    ;; ---

  (define-constant pot-type "sequential")
  ;; Units used by PoX-5 (rewards per uSTX) and Fastpool (fees)
    (define-constant POX5_REWARD_PRECISION u1000000000000000000)
    (define-constant BIPS_DENOMINATOR u10000)
    ;; Smallest yield per winner that still pays every winner 1 sat after the 10% fees
    (define-constant MIN_YIELD_PER_WINNER u2)
  ;; ---
  ;; Platform, pot-treasury and admin addresses
    (define-constant platform_address (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspots get-platform-treasury))
    (define-constant pot_treasury_address current-contract)
    (define-constant pot_admin tx-sender)
  ;; ---

  ;; Get PoX Info and return pool config
    (define-constant pox_data (unwrap! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 get-pox-info) err_not_found))
    (define-constant more_than_one_cycle (+ (get prepare-cycle-length pox_data) (get reward-cycle-length pox_data)))
  ;; ---
;; --------------------------------------------------------------------------------------------

;; DATA VAR'S
  ;; Pot Starter Principal
  (define-data-var pot-starter-principal (optional principal) none)
  ;; Pot Claimer Principal
  (define-data-var pot-claimer-principal (optional principal) none)
  ;; Winners values
  (define-data-var winners-values (optional {winner-id: uint, winner-address: principal}) none)

  ;; Locking Mechanism To Prevent Participants From Trying To Join The Pot While The Pot Is Stacked In Pool
  (define-data-var locked bool false)
  (define-data-var lock-burn-height (optional uint) none)
  (define-data-var first-user-joined (optional uint) none)

  (define-data-var pot-name (string-ascii 255) "")
  (define-data-var pot-cycle uint u1)
  (define-data-var pot-min-amount uint u100000000)
  (define-data-var last-pot-participant uint u0)
  (define-data-var next-winner-id uint u0)
  (define-data-var pot-max-participants uint u0)
  (define-data-var pot-session-ended bool false)
  (define-data-var pot-cancelled bool false)
  ;; Participants and sponsors got their STX back. Set once, so later STX donations cannot trigger it again (V5-06)
  (define-data-var principals-returned bool false)
  ;; Treasury staked at start. Stays readable while the STX is locked and after it was returned (V5-14)
  (define-data-var pot-start-value uint u0)
  
  (define-data-var sponsor-amount uint u0)
  (define-data-var last-sponsors-count uint u0)
  (define-data-var expected-total-platform-sponsor-yield uint u0)
  ;; Platform sponsor contracts registered at init; every claim has to name them (V5-14)
  (define-data-var platform-sponsors (list 3 principal) (list))

  (define-data-var initiated bool false)
;; --------------------------------------------------------------------------------------------

;; STORAGE MAP'S
  ;; Pot Participants Maps
    (define-map pot-participants-by-principal principal uint)
    (define-map pot-participants-by-id uint {participant: principal, amount: uint})

  ;; Sponsors Maps
    (define-map sponsors-by-principal principal uint)
    (define-map sponsors-by-id uint {participant: principal, amount: uint})
    
  ;; Platform sponsor tickets (sponsor contract -> ticket-id)
    (define-map platform-sponsor-tickets principal {ticket: uint, state: bool})

  ;; Reward cycles map: one recorded cycle per joiner, catch-up via claimed.
    (define-map reward-cycles uint {winner-id: uint, cycle: uint, claimed: bool})
    ;; (define-map reward-cycles-to-winners-by-cycle uint uint)
;; --------------------------------------------------------------------------------------------

;; READ ONLY FUNCTION
  ;; Pot validations
    ;; Pot Join Start validation
    (define-read-only (can-join-pot)
      (not (var-get locked))
    )

    (define-read-only (participant-ids)
      (unwrap-panic (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-vrf generate-list u0 (var-get last-pot-participant)))
    )

    (define-read-only (get-reward-cycle-by-index (index uint))
      (get cycle (unwrap-panic (map-get? reward-cycles index)))
    )

    ;; The one cycle whose rewards may still grow. PoX-5 computes the second half of a cycle's rewards
    ;; only after the cycle has ended; all cycles below this one are final (V5-13).
    (define-read-only (get-open-cycle)
      (let ((computed-until (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 get-last-reward-compute-height)))
        (if (> computed-until u0)
          (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 burn-height-to-reward-cycle (+ computed-until u1))
          u0
        )
      )
    )

    (define-private (collect-due-winner (index uint) (acc {open-cycle: uint, winners: (list 100 uint)}))
      (match (map-get? reward-cycles index)
        row
          (if (and (not (get claimed row)) (< (get cycle row) (get open-cycle acc)))
            (merge acc {winners: (unwrap-panic (as-max-len? (append (get winners acc) index) u100))})
            acc
          )
        acc
      )
    )

    ;; Winners (by index) that are unpaid and whose cycle rewards are final, oldest first
    (define-read-only (get-due-winners)
      (get winners (fold collect-due-winner (participant-ids) {open-cycle: (get-open-cycle), winners: (list)}))
    )

    (define-read-only (unpaid-due-count)
      (len (get-due-winners))
    )

    ;; Claim when the rewards of an unpaid cycle are final, or when STX has unlocked. After the session
    ;; ended, claims stay open for sponsor rewards that arrive late (V5-22).
    (define-read-only (can-claim-pot)
      (or
        (> (unpaid-due-count) u0)
        (can-return-principals)
        (var-get pot-session-ended)
      )
    )

    ;; STX can go back once the stake has ended and PoX-5 shows nothing locked. A balance check is not
    ;; enough: anyone can send the pot 1 uSTX while the treasury is still locked (V5-06).
    (define-read-only (can-return-principals)
      (and
        (var-get locked)
        (not (var-get principals-returned))
        (>= burn-block-height (get cycle-end (unwrap! (get-pool-config) false)))
        (is-eq (get locked (stx-account current-contract)) u0)
      )
    )

    ;; One cycle after the oldest unpaid winner's cycle (or after the release, if nobody is due) a claim may
    ;; leave sponsors out, so that a broken sponsor contract cannot hold back the remaining rewards
    (define-read-only (can-omit-sponsors)
      (match (element-at? (get-due-winners) u0)
        index (> burn-block-height (+ (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 reward-cycle-to-burn-height (+ (get-reward-cycle-by-index index) u1)) more_than_one_cycle))
        (> burn-block-height (+ (get reward-release (unwrap! (get-pool-config) false)) more_than_one_cycle))
      )
    )

    ;; This function validates that the reward covers the pot deployment fees`
    (define-read-only (is-pot-value-target-met)
      (>= (- (stx-get-balance current-contract) (var-get sponsor-amount)) (* (var-get pot-min-amount) (var-get pot-max-participants)))
    )

    (define-read-only (is-pot-locked)
      (var-get locked)
    )
  ;; ---
 
  ;; Participants values getter helper
    (define-read-only (get-pot-participant-values (participant principal))
      (map-get? pot-participants-by-id (unwrap! (map-get? pot-participants-by-principal participant) none))
    )

    (define-read-only (get-by-id-helper-private (n uint))
      (map-get? pot-participants-by-id n)
    )
  ;; ---

  (define-read-only (get-pool-config)
    (let (
        (first (get first-burnchain-block-height pox_data))
        (cycle-len (get reward-cycle-length pox_data))
        (prepare-len (get prepare-cycle-length pox_data))
        (cycle (/ (- (default-to burn-block-height (var-get lock-burn-height)) first) cycle-len))
        ;; Next reward-cycle boundary after lock (join / prepare window)
        (next-cycle-start (+ first (* (+ cycle u1) cycle-len)))
        ;; PoX-5 unlock height = start of cycle (lock-cycle + 1 + staked-cycles)
        (n (if (is-eq (var-get pot-cycle) u0) u1 (var-get pot-cycle)))
        (unlock-cycle-start (+ first (* (+ cycle u1 n) cycle-len)))
      )
      (ok {
        join-end: (- (- next-cycle-start prepare-len) u300),
        prepare-start: (- next-cycle-start prepare-len),
        cycle-end: unlock-cycle-start,
        reward-release: (+ unlock-cycle-start u432),
      })
    )
  )

  (define-read-only (get-pot-details)
    (ok 
      {
        pot-participants-count: (var-get last-pot-participant),
        pot-value: (if (var-get locked) (var-get pot-start-value) (stx-get-balance current-contract)),
        pot-sponsor-amount: (var-get sponsor-amount),
        pot-reward-amount: (unwrap-panic (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sbtc-token get-balance current-contract)),
        pot-participant-values: (get-pot-participant-values tx-sender),
        
        winners-values: (var-get winners-values),
        pot-starter-address: (var-get pot-starter-principal),
        pot-claimer-address: (var-get pot-claimer-principal),
        
        pool-config: (unwrap-panic (get-pool-config)),
        pot-locked: (var-get locked),
        pot-lock-burn-height: (default-to burn-block-height (var-get lock-burn-height)),
        pot-cancelled: (var-get pot-cancelled),
        is-participant: (is-some (map-get? pot-participants-by-principal tx-sender)),
        is-sponsor: (is-some (map-get? sponsors-by-principal tx-sender)),
        is-initiated: (var-get initiated),
        
        platform-estimated-yield: (var-get expected-total-platform-sponsor-yield)
      }
    )
  )

  (define-read-only (get-pot-treasury)
    (ok pot_treasury_address)
  )

  (define-read-only (get-pot-admin)
    (ok pot_admin)
  )

  ;; Platform sponsors a claim has to name
  (define-read-only (get-platform-sponsors)
    (var-get platform-sponsors)
  )

  (define-read-only (get-pot-id)
    (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspots get-token-id current-contract)
  )

  (define-read-only (get-pot-participants-list)
    (let (
        (participants-count (var-get last-pot-participant))
        (n (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-vrf generate-list u0 participants-count))
        (participants (match n
          value (map get-by-id-helper-private value)
          (list)
        ))
      )
      (ok participants)
    )
  )

  (define-read-only (get-by-id-helper-sponsor (n uint))
    (map-get? sponsors-by-id n)
  )

  ;; Read-Only public function that gets all participants
  (define-read-only (get-sponsors-list)
    (let 
      (
        (n (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-vrf generate-list u0 (var-get last-sponsors-count)))
        (participants 
          (match n
            value (map get-by-id-helper-sponsor value)
            (list)
          )
        )
      )
      (ok participants)
    )
  )

  (define-read-only (get-winner) 
    (var-get winners-values)
  )

  (define-read-only (get-reward-cycles) 
    (map get-reward-cycle-by-index (participant-ids))
  )
;; --------------------------------------------------------------------------------------------

;; PRIVATE FUNCTION
  ;; Sponsor helper  
    (define-private (register-to-platform-sponsor (pot <stackspot-pots-trait>) (sponsor <stackspot-sponsor-trait>))
      (let 
        (
          (ticket (unwrap-panic (as-contract? () (try! (contract-call? sponsor sponsor-event pot)))))
          (estimated-sponsor-rewards (unwrap-panic (contract-call? sponsor get-total-rule-score)))
        ) 
        ;; Record sponsor and registered ticket
        (map-set platform-sponsor-tickets (contract-of sponsor) {ticket: ticket, state: (> ticket u0)})
        (var-set platform-sponsors (unwrap-panic (as-max-len? (append (var-get platform-sponsors) (contract-of sponsor)) u3)))
        (var-set expected-total-platform-sponsor-yield (+ (var-get expected-total-platform-sponsor-yield) estimated-sponsor-rewards))
        (ok {sponsor-contract: (contract-of sponsor), ticket-id: ticket})
      )
    )
  ;; ---

  ;; Platform Spponsor yield withdraws
    (define-private (claim-one-platform-sponsor (sponsor <stackspot-sponsor-trait>) (pot-contract (response <stackspot-pots-trait> uint)))
      (let (
          (ticket-id (unwrap-panic (map-get? platform-sponsor-tickets (contract-of sponsor))))
          (ticket (get ticket ticket-id))
          (pot (unwrap-panic pot-contract))
        )
        (try! (as-contract? ((with-nft (contract-of sponsor) "pot-ticket" (list ticket))) (try! (contract-call? sponsor claim-sponsor-reward pot ticket))))
        pot-contract
      )
    )
  ;; ---

  ;; Checks that a claim names every platform sponsor of this pot (V5-14)
    (define-private (get-sponsor-principal (sponsor <stackspot-sponsor-trait>))
      (contract-of sponsor)
    )

    ;; Whoever opens the pot chooses its sponsors, so only code that the registry approved may act as one (V5-21)
    (define-private (is-sponsor-allowed (sponsor principal))
      (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspots validate-platform-sponsor-contract sponsor)
    )

    (define-private (check-sponsor-named (sponsor principal) (acc {named: (list 5 principal), complete: bool}))
      (merge acc {complete: (and (get complete acc) (is-some (index-of? (get named acc) sponsor)))})
    )

    (define-private (are-all-sponsors-named (sponsors (list 5 <stackspot-sponsor-trait>)))
      (get complete (fold check-sponsor-named (var-get platform-sponsors) {named: (map get-sponsor-principal sponsors), complete: true}))
    )
  ;; ---

  (define-private (return-participant-principals (participant-value (optional {participant: principal, amount: uint})) (result (response bool uint)))
    (let (
        (participant (unwrap-panic (get participant participant-value)))
        (principal-amount (unwrap-panic (get amount participant-value)))
      )
      (try! (stx-transfer-memo? principal-amount tx-sender participant (unwrap-panic (to-consensus-buff? "participant principal"))))
      result
    )
  )

  (define-private (dispatch-principals)
    (let 
      (
        (participants (unwrap-panic (get-pot-participants-list)))
      )
      (try! (fold return-participant-principals participants (ok true)))
      (ok true)
    )
  )

  (define-private (dispatch-sponsor-principals)
    (let (
        (sponsors-addresses (unwrap-panic (get-sponsors-list)))
      )
      (try! (fold return-participant-principals sponsors-addresses (ok true)))
      (ok true)
    )
  )

  ;; Returns all STX to participants and sponsors. Callers check can-return-principals first.
  (define-private (release-principals)
    (let (
        (total-sponsor-amount (var-get sponsor-amount))
        (total-participants-amounts (- (stx-get-balance current-contract) total-sponsor-amount))
      )
      (var-set principals-returned true)
      (var-set sponsor-amount u0)
      (and
        (> total-participants-amounts u0)
        (try! (as-contract? ((with-stx total-participants-amounts)) (try! (dispatch-principals))))
      )
      (and
        (> total-sponsor-amount u0)
        (try! (as-contract? ((with-stx total-sponsor-amount)) (try! (dispatch-sponsor-principals))))
      )
      (ok true)
    )
  )

  (define-private (dispatch-rewards-with-sbtc (amount uint) (from principal) (to principal) (memo (optional (buff 32))))
    (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sbtc-token transfer amount from to memo)
  )

  ;; Pays one winner. Callers pass due winners only, or all winners once the session has ended.
  (define-private (pay-reward (index uint) (amount (response uint uint)))
    (let (
        (transfer-amount (try! amount))
        (row (unwrap! (map-get? reward-cycles index) err_not_found))
        (winners-address (unwrap! (get participant (map-get? pot-participants-by-id index)) err_not_found))
      )
      (if (is-eq transfer-amount u0)
        (ok transfer-amount)
        (begin
          (try! (dispatch-rewards-with-sbtc transfer-amount current-contract winners-address (to-consensus-buff? "winner reward")))
          (map-set reward-cycles index (merge row {claimed: true}))
          (var-set next-winner-id (+ index u1))
          (var-set winners-values (some {winner-id: index, winner-address: winners-address}))
          (ok transfer-amount)
        )
      )
    )
  )

  ;; sBTC this pot already received for a cycle. Anyone can settle and pay out its first half early. It
  ;; belongs to that cycle's winner, so it is kept back while others are paid (V5-13, V5-19).
  (define-private (get-received-rewards (cycle uint))
    (let (
        (shares (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 get-staker-shares-staked-for-cycle current-contract cycle none 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool))
        (settled-per-ustx (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 get-staker-rewards-per-token-settled-for-cycle 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool cycle none current-contract))
        (gross (/ (* shares settled-per-ustx) POX5_REWARD_PRECISION))
        (fees (/ (* gross (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool get-fee-bips-for-cycle cycle none)) BIPS_DENOMINATOR))
      )
      (- gross fees)
    )
  )

  ;; Split pot sBTC yield: 1% platform, 5% pot owner, 2% starter, 2% claimer, rest catch-up winners
  (define-private (dispatch-rewards (pot-yield uint) (due-winners (list 100 uint)))
    (let (
        (pot-fee (/ (* pot-yield u5) u100))
        (platform-royalty-reward (/ (* pot-yield u1) u100))
        (pot-starter-address (unwrap-panic (var-get pot-starter-principal)))
        (pot-starter-reward (/ (* pot-yield u2) u100))
        (claimer-address (unwrap-panic (var-get pot-claimer-principal)))
        (claimer-reward (/ (* pot-yield u2) u100))
        (winner-reward (- pot-yield platform-royalty-reward pot-fee pot-starter-reward claimer-reward))
        (unpaid-due (len due-winners))
      )

      (and
        (> platform-royalty-reward u0)
        (try! (dispatch-rewards-with-sbtc platform-royalty-reward current-contract platform_address (to-consensus-buff? "platform royalty reward")))
      )
      (and
        (> pot-fee u0)
        (try! (dispatch-rewards-with-sbtc pot-fee current-contract pot_admin (to-consensus-buff? "pot fee reward")))
      )
      (and
        (> pot-starter-reward u0)
        (try! (dispatch-rewards-with-sbtc pot-starter-reward current-contract pot-starter-address (to-consensus-buff? "pot starter reward")))
      )
      (and
        (> claimer-reward u0)
        (try! (dispatch-rewards-with-sbtc claimer-reward current-contract claimer-address (to-consensus-buff? "claimer reward")))
      )
      (and
        (and (> winner-reward u0) (> unpaid-due u0))
        (begin
          (try! (fold pay-reward due-winners (ok (/ winner-reward unpaid-due))))
          true
        )
      )
      
      (ok true)
    )
  )

  ;; Record consecutive reward cycles: current+1 .. current+n
  (define-private (record-reward-cycles-helper (index uint) (prev-cycle uint))
    (let ((cycle (+ prev-cycle u1)))
      (map-set reward-cycles index {winner-id: index, cycle: cycle, claimed: false})
      ;; (map-set reward-cycles-to-winners-by-cycle cycle index)
      cycle
    )
  )

  (define-private (record-reward-cycles)
    (let (
        (current-cycle (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 current-pox-reward-cycle))
      )
      (fold record-reward-cycles-helper (participant-ids) current-cycle)
      (get-reward-cycles)
    )
  )

  ;; Settles the cycle of one due winner: crystallize signer rewards, then settle this pot's share.
  ;; If Fastpool or PoX-5 cannot settle the cycle, its winner stays unpaid and the others go on. A winner
  ;; is marked as paid only once, so paying one without the rewards of the cycle would lose them (V5-13).
  ;; What the pot already received for the unpaid winners is added up, to be kept back for them (V5-19).
  (define-private (settle-due-winner (index uint) (acc {winners: (list 100 uint), paused: (list 100 uint), paused-rewards: uint, failed-rewards: uint, fee: uint}))
    (let (
        (reward-cycle (get-reward-cycle-by-index index))
        (signer-earned (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 get-earned 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool reward-cycle none))
        (signer-error (if (is-eq signer-earned u0)
          none
          (match (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool claim-rewards (list) reward-cycle) claimed_ none code (some code))
        ))
        (pot-earned (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool get-earned-staker-rewards current-contract reward-cycle none))
        (pot-settled (or (is-eq (get earned pot-earned) u0) (is-ok (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool settle-staker-rewards current-contract reward-cycle none))))
      )
      (if (and (is-none signer-error) pot-settled)
        (merge acc {
          winners: (unwrap-panic (as-max-len? (append (get winners acc) index) u100)),
          fee: (+ (get fee acc) (get fees pot-earned))
        })
        (let ((received (get-received-rewards reward-cycle)))
          (if (and pot-settled (is-eq signer-error (some POX5_ERR_REWARDS_PAUSED)) (> received u0))
            (merge acc {
              paused: (unwrap-panic (as-max-len? (append (get paused acc) index) u100)),
              paused-rewards: (+ (get paused-rewards acc) received)
            })
            (merge acc {failed-rewards: (+ (get failed-rewards acc) received)})
          )
        )
      )
    )
  )

  ;; Settle the cycles of the due winners, then collect everything Fastpool owes this pot. Anyone can
  ;; settle a cycle for the pot without paying it out, so pending rewards are collected in any case.
  ;; `kept` is what the pot received for due winners who are not paid now. PoX-5 never pays the rest of a
  ;; paused cycle, so once no other winner can be paid, the winners of such cycles share what the pot
  ;; received for them. A winner whose paused cycle paid nothing stays unpaid (V5-19).
  (define-private (pull-pool-rewards (due-winners (list 100 uint)))
    (let (
        (settled (fold settle-due-winner due-winners {winners: (list), paused: (list), paused-rewards: u0, failed-rewards: u0, fee: u0}))
        (any-settled (> (len (get winners settled)) u0))
        (kept (+ (get failed-rewards settled) (if any-settled (get paused-rewards settled) u0)))
        (pending (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool get-pending-payout current-contract))
      )
      (and (> pending u0) (> (get amount (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool payout current-contract))) u0))
      (ok {winners: (if any-settled (get winners settled) (get paused settled)), kept: kept, reward: pending, fee: (get fee settled)})
    )
  )

  (define-private (all-winners-claimed (index uint) (res (response bool uint)))
    (let ((ok-so-far (try! res)))
      (match (map-get? reward-cycles index)
        row (ok (and ok-so-far (get claimed row)))
        (ok ok-so-far)
      )
    )
  )
;; ---------------------------------------------------------------------------

;; PUBLIC FUNCTION
  ;; Pot Configuration inits
    (define-public (init-pot (min-amount uint) (max-participants uint) (name (string-ascii 255)) (contract <stackspot-pots-trait>) (sponsors (list 3 <stackspot-sponsor-trait>)))
      (begin
        (asserts! (is-eq tx-sender pot_admin) err_admin_only)
        (asserts! (not (var-get initiated)) err_already_init)
        (asserts! (is-eq (contract-of contract) current-contract) err_unauthorized)
        (asserts! (<= max-participants u96) err_invalid_argument_value) ;; One cycle per participant, and PoX-5 locks for at most 96 cycles (V5-20)
        (asserts! (is-eq (len (filter is-sponsor-allowed (map get-sponsor-principal sponsors))) (len sponsors)) err_sponsor_not_allowed) ;; Ensures every sponsor runs approved code (V5-21)

        (var-set pot-name name)
        (var-set pot-min-amount min-amount)
        (var-set pot-max-participants max-participants)
        (var-set initiated true)

        (let 
          (
            (sponsor-tickets (map register-to-platform-sponsor (list contract contract contract) sponsors))
            (payload (unwrap-panic (to-consensus-buff? 
              {
                event: "init-pot",
                owner: tx-sender,
                contract: current-contract,
                cycles: (var-get pot-cycle),
                pot-name: name,
                type: pot-type,
                pot-reward-token: "sbtc",
                min-amount: (var-get pot-min-amount),
                max-participants: (var-get pot-max-participants),
                sponsors: sponsor-tickets,
                burn-block-height: burn-block-height,
                signer: 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool,
                pox: 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5,
              }
            )))
          )

          (print payload)

          (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspots register-pot payload contract)
        )
      )
    )

  ;; Function to join pot as a participant
    (define-public (join-pot (amount uint))      
      (let 
        (
          (index-participants (var-get last-pot-participant))
          (max-participants (var-get pot-max-participants))
          (min-amount (var-get pot-min-amount))
        )
          
        (asserts! (var-get initiated) err_not_initiated) ;; Ensures the pot is initialized
        (asserts! (can-join-pot) err_pot_join_closed) ;; Ensures pot is not locked and still joinable
        (asserts! (<= index-participants (- max-participants u1)) err_max_participants_reached) ;; Ensures the new index is withen allowed maximum entries indexing
        (asserts! (>= amount min-amount) err_insufficient_amount) ;; Ensures join amount is above allowed minimum entry amount
        (asserts! (not (is-eq tx-sender current-contract)) err_unauthorized) ;; Ensures tx-sender is not the current pot address
        (asserts! (not (var-get pot-cancelled)) err_pot_cancelled) ;; Ensures pot has not beign canclled
        (asserts! (is-none (map-get? pot-participants-by-principal tx-sender)) err_duplicate_participant) ;; Ensures new users hasn't joined before

        ;; Transfers User's Delegated Amount To Pot Treasury
        (try! (stx-transfer? amount tx-sender pot_treasury_address))

        ;; Registers Participants Values To The Pot Maps
        (map-insert pot-participants-by-principal tx-sender index-participants)
        (map-insert pot-participants-by-id index-participants {participant: tx-sender, amount: amount})

        ;; Updates Last Participant To Next Pot Joiner's index
        (var-set last-pot-participant (+ index-participants u1))
        ;; Sequential: stake / recorded cycles follow joiner count
        (var-set pot-cycle (var-get last-pot-participant))

        ;; Set first user joined burn height
        (and
          (is-none (var-get first-user-joined))
          (var-set first-user-joined (print (some burn-block-height)))
        )

        ;; Action Log (pot + stackspots)
        (let ((payload (unwrap! (to-consensus-buff? 
            {
              event: "join-pot",
              sender: tx-sender,
              participant: tx-sender,
              amount: amount,
              index: index-participants,
              pot-contract: current-contract,
              pot-name: (var-get pot-name),
              pot-type: pot-type,
              pot-details: (unwrap-panic (get-pot-details)),
              burn-block-height: burn-block-height,
            }) err_not_found))
          )
          (print payload)
          (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspots log-join-pot payload))
        )

        ;; Execution Complete
        (ok true)
      )
    )

  ;; Function to join pot as a sponsor
    (define-public (join-pot-as-sponsor (amount uint))
      (begin
        (asserts! (> amount u0) err_insufficient_amount) ;; Ensures sponsore amount is greater than 0
        (asserts! (var-get initiated) err_not_initiated) ;; Ensures pot is initialized
        (asserts! (can-join-pot) err_pot_join_closed) ;; Ensures pot is not locked
        (asserts! (not (is-eq tx-sender current-contract)) err_unauthorized) ;; Ensures tx-sender is not current pot address
        (asserts! (not (var-get pot-cancelled)) err_pot_cancelled) ;; Ensures pot is not cancelled
        (asserts! (<= (var-get last-sponsors-count) u99) err_max_sponsors_reached) ;; Ensures Sponsors are not more than 100
        (asserts! (is-none (map-get? sponsors-by-principal tx-sender)) err_duplicate_sponsor) ;; Ensures there are no duplicate entries for sponsors

        ;; Transfers Sponsor's Amount To Pot
        (try! (stx-transfer? amount tx-sender current-contract))

        ;; Registers Sponsors Values To The Sponsors Maps
        (map-insert sponsors-by-principal tx-sender (var-get last-sponsors-count))
        (map-insert sponsors-by-id (var-get last-sponsors-count) {participant: tx-sender, amount: amount})

        ;; Updates Sponsor Amount
        (var-set sponsor-amount (+ (var-get sponsor-amount) amount))

        ;; Updates Last Sponsor To Next Sponsor Joiner
        (var-set last-sponsors-count (+ (var-get last-sponsors-count) u1))

        ;; Action Log (pot + stackspots)
        (let (
            (payload (unwrap! (to-consensus-buff? {
              event: "join-pot-as-sponsor",
              sender: tx-sender,
              sponsor: tx-sender,
              amount: amount,
              sponsors-count: (var-get last-sponsors-count),
              pot-contract: current-contract,
              pot-name: (var-get pot-name),
              pot-type: pot-type,
              pot-details: (unwrap-panic (get-pot-details)),
              burn-block-height: burn-block-height,
            }) err_not_found))
          )
          (print payload)
          (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspots log-join-pot-as-sponsor payload))
        )

        ;; Execution Complete
        (ok true)
      )
    )

  ;; Function that Starts the delegations of the pot
    (define-public (start-pot (pot-contract <stackspot-pots-trait>))
      (let 
        (
          (total-treasury-balance (stx-get-balance current-contract))
          (joiners (var-get last-pot-participant))
          (pool-config (unwrap-panic (get-pool-config)))
          (prepare-start (get prepare-start pool-config))
        )
        (asserts! (not (var-get locked)) err_pot_already_started) ;; Ensures pot is not locked at point of start
        (asserts! (> joiners u0) err_invalid_argument_value)
        (asserts! (is-pot-value-target-met) err_insufficient_reward) ;; Ensures traget amount is met before permiting pot delegations to pox
        (asserts! (not (var-get pot-cancelled)) err_pot_cancelled) ;; Ensures pot is not cancelled
        (asserts! (is-eq current-contract (contract-of pot-contract)) err_unauthorized) ;; Ensures pot-contract is the current contract
        (asserts! (< burn-block-height prepare-start) err_try_again_after_prepare_start) ;; Ensures burn block height is greater than prepare start

        ;; One recorded reward cycle per joiner
        (var-set pot-cycle joiners)

        ;; Stake treasury into PoX-5 via Fastpool
        (try! (as-contract? ((with-stx total-treasury-balance) (with-staking total-treasury-balance))
          (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 stake 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool total-treasury-balance joiners burn-block-height none))
        ))

        (record-reward-cycles)

        ;; Set lock burn height
        (var-set lock-burn-height (some burn-block-height))

        ;; Set pot starter principal
        (var-set pot-starter-principal (some tx-sender))

        ;; Remember the staked value for sponsor rules
        (var-set pot-start-value total-treasury-balance)

        ;; Lock pot
        (var-set locked true)

        ;; Action Log (pot + stackspots)
        (let (
            (payload  
              {
                event: "start-pot",
                sender: tx-sender,
                pot-starter-principal: tx-sender,
                pot-contract: current-contract,
                pot-name: (var-get pot-name),
                pot-type: pot-type,
                pot-cycle: (var-get pot-cycle),
                pot-min-amount: (var-get pot-min-amount),
                pot-max-participants: (var-get pot-max-participants),
                pot-treasury: pot_treasury_address,              
                pot-value: total-treasury-balance,
                pot-locked: (var-get locked),
                pot-lock-burn-height: (default-to burn-block-height (var-get lock-burn-height)),
                pot-cancelled: (var-get pot-cancelled),
                burn-block-height: burn-block-height,
                reward-cycles: (get-reward-cycles),
              }
            )
          )
          (print (merge {pot-participants: (unwrap! (get-pot-participants-list) err_not_found)} payload))
          (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspots log-start-pot (unwrap! (to-consensus-buff? payload ) err_not_found)))
        )

        ;; Execution complete
        (ok true)
      )
    )

  ;; Function that rewards the pot winner, returns participants principals and rewards pot starter and claimer
    (define-public (claim-pot-reward (pot-contract <stackspot-pots-trait>) (sponsors (list 5 <stackspot-sponsor-trait>)))
      (begin
        ;; Validate can claim pot
        (asserts! (not (var-get pot-cancelled)) err_pot_cancelled) ;; Ensures pot wasn't cancelled
        (asserts! (can-claim-pot) err_pot_claim_not_reached) ;; Ensures sBTC rewards can be claimed
        (asserts! (is-eq current-contract (contract-of pot-contract)) err_unauthorized) ;; Ensures the current contract is the passed pot contract

        (asserts! (or (are-all-sponsors-named sponsors) (can-omit-sponsors)) err_sponsors_missing) ;; Ensures no sponsor reward is skipped

        ;; Pull platform-sponsor sBTC onto this pot before STX/sBTC distributions
        (try! (fold claim-one-platform-sponsor sponsors (ok pot-contract)))

        (let 
          (
            ;; Get pot details
            (pot-details (unwrap-panic (get-pot-details)))
            (rewards-cycle (get-reward-cycles))
            (pulled-rewards (try! (pull-pool-rewards (get-due-winners))))
            ;; After the session ended nobody is due; late sponsor rewards go to all winners in equal parts (V5-22)
            (due-winners (if (var-get pot-session-ended) (participant-ids) (get winners pulled-rewards)))
            ;; @value: pot ID
            ;; @value: pot winner's ID
            ;; @value: pot winner's {participant: principal, amount: uint}
            ;; @value: pot winner's principal
            ;; @value: pot winner's reward
            (pot-id (get-pot-id))
            (total-participants (get pot-participants-count pot-details))
            (participants (unwrap-panic (get-pot-participants-list))) ;; Get participants list
            (sbtc-balance (unwrap-panic (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sbtc-token get-balance current-contract)))
            (kept-rewards (+ (get-received-rewards (get-open-cycle)) (get kept pulled-rewards)))
            ;; Rewards for the winners paid now. Without a winner nothing is split, so no fee is taken twice.
            (pot-yield (if (and (> (len due-winners) u0) (>= sbtc-balance (+ kept-rewards (* (len due-winners) MIN_YIELD_PER_WINNER)))) (- sbtc-balance kept-rewards) u0))
            ;; Get stacked reward
            (pot-starter (get pot-starter-address pot-details))
            (pot-starter-reward (if (> pot-yield u0) (* (/ pot-yield u100) u2) u0))
            ;; Calculate pot starter's reward
            (claimer tx-sender) ;; Calculate claimer's reward
            (claimer-reward (if (> pot-yield u0) (* (/ pot-yield u100) u2) u0))
            ;; Calculate winner's reward 90% of stacked reward or 100% of stacked reward
            (total-balance (stx-get-balance current-contract))
            ;; current target amount
            (current-target-amount (* (var-get pot-min-amount) (var-get last-pot-participant)))
          )
          (asserts! (or (> pot-yield u0) (>= total-balance current-target-amount)) err_insufficient_reward)
          ;; Set pot claimer principal
          (var-set pot-claimer-principal (some tx-sender))

          ;; Catch-up sBTC first. Return STX only after funds unlock (not on early cycle claims).
          (if (> pot-yield u0) 
            (try! (as-contract? ((with-ft 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sbtc-token "sbtc-token" pot-yield))
                (try! (dispatch-rewards pot-yield due-winners))
              )
            )
            false
          )

          (and (can-return-principals) (try! (release-principals)))

          ;; The session ends when the STX is back and every winner was paid
          (and
            (var-get principals-returned)
            (try! (fold all-winners-claimed (participant-ids) (ok true)))
            (var-set pot-session-ended true)
          )

          ;; Action Log (pot + stackspots). Full participant list stays on the pot print;
          ;; the stackspots buff omits it so it fits `(buff 2048)`.
            (let 
              (
                (payload 
                  {
                    event: "claim-pot-reward",
                    sender: tx-sender,

                    pot-contract: current-contract,
                    pot-participants-count: total-participants,                  
                    pot-value: total-balance,
                    pot-yield-amount: pot-yield,

                    winners-values: (var-get winners-values),

                    starter-address: pot-starter,
                    starter-reward-amount: pot-starter-reward,

                    claimer-address: claimer,
                    claimer-reward-amount: claimer-reward,

                    pot-id: pot-id,
                    pot-address: current-contract,
                    pot-owner: pot_admin,

                    pot-name: (var-get pot-name),
                    pot-type: pot-type,
                    pot-cycle: (var-get pot-cycle),
                    pot-reward-token: "sbtc",
                    pot-min-amount: (var-get pot-min-amount),
                    pot-max-participants: (var-get pot-max-participants),

                    origin-contract-sha-hash: (unwrap-panic (contract-hash? current-contract)),
                    stacks-block-height: stacks-block-height,
                    burn-block-height: burn-block-height,
                    lock-burn-height: (default-to burn-block-height (var-get lock-burn-height)),
                    pot-cancelled: (var-get pot-cancelled),
                    pot-is-init: (var-get initiated),
                  }
                )
              )          

              (print (merge 
                {
                  pot-participants: participants,
                  sponsors: (get-sponsors-list),
                  pulled-rewards: {success: true, reward: (get reward pulled-rewards), fee: (get fee pulled-rewards)},
                  rewards-cycle: rewards-cycle,
                } payload)
              )

              (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspots log-claim-pot-reward (unwrap-panic (to-consensus-buff? payload))))
            )     
          ;;  ---

          ;; Execution complete
          (ok true)
        )
      )
    )

  ;; Returns all STX once PoX-5 has unlocked it. Anyone can call it. It needs no reward, no sponsor and
  ;; no registry, so nothing that blocks claim-pot-reward can hold the principals back (V5-12).
    (define-public (return-principals)
      (begin
        (asserts! (not (var-get principals-returned)) err_pot_session_ended) ;; Ensures STX is returned only once
        (asserts! (can-return-principals) err_too_early) ;; Ensures the pot was started and its STX is unlocked
        (try! (release-principals))
        (print {
          event: "return-principals",
          sender: tx-sender,
          pot-contract: current-contract,
          pot-value: (var-get pot-start-value),
          burn-block-height: burn-block-height,
        })
        (ok true)
      )
    )

    (define-public (cancel-pot (pot-contract <stackspot-pots-trait>))
      (let
        (
          (total-delgations (stx-get-balance current-contract))
          (total-participants-delegations (- total-delgations (var-get sponsor-amount)))
          (is-locked (> (get locked (stx-account current-contract)) u0))
        )
        (asserts! (var-get initiated) err_not_initiated) ;; Ensures the pot is initialized
        (asserts! (is-none (var-get lock-burn-height)) err_too_early)
        (asserts! (not is-locked) err_too_early)
        (match (var-get first-user-joined)
          joined (asserts! (> burn-block-height (+ joined more_than_one_cycle)) err_too_early)
          (asserts! (is-eq tx-sender pot_admin) err_unauthorized)
        )
        (asserts! (is-eq (contract-of pot-contract) current-contract) err_unauthorized)

        ;; Unstake treasury from PoX-5 if intended staked cycle has passed
        (if is-locked
          (begin 
            (try! (as-contract? ((with-pox))
              (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 unstake 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool))
            ))
            true
          )
          false
        )

        ;; Returns participants principals
        (try! 
          (as-contract? ((with-stx total-participants-delegations))
            (try! (dispatch-principals))
          )
        )

        ;; Returns sponsors principals
        (try! 
          (as-contract? ((with-stx (var-get sponsor-amount)))
            (try! (dispatch-sponsor-principals))
          )
        )

        ;; Set pot cancelled to true
        (var-set pot-cancelled true)
        (var-set sponsor-amount u0)

        ;; Action Log (pot + stackspots)
        (let (
            (payload (unwrap-panic (to-consensus-buff? {
              event: "cancel-pot",
              sender: tx-sender,
              pot-contract: current-contract,
              pot-cancelled: (var-get pot-cancelled),
              pot-value: total-delgations,
              pot-participants-count: (var-get last-pot-participant),
              pot-name: (var-get pot-name),
              pot-type: pot-type,
              pot-details: (unwrap-panic (get-pot-details)),
              burn-block-height: burn-block-height,
            })))
          )
          (print payload)
          ;; The registry rejects the log once this pot's code is no longer approved. That must not keep
          ;; the STX here: such a pot cannot start either, so cancelling is the only way out (V5-23).
          (is-ok (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspots log-cancel-pot payload))
        )

        ;; Execution complete
        (ok true)
      )
    )

  ;; Function that cancels pot activities, returns all participants STX and attempts to claim any yield if there be any

;; ---------------------------------------------------------------------------

;; Pot initialization and pot registeration  
;; Pre init logging and pot registerations
  (define-constant PRE_INIT_LOG (unwrap-panic (to-consensus-buff? 
    {
      event: "pre-init",
      sender: tx-sender,
      pot-cycle: (var-get pot-cycle),
      pot-min-amount: (var-get pot-min-amount),
      pot-max-participants: (var-get pot-max-participants),
      pot-name: (var-get pot-name),
      pot-type: pot-type,
      pot-is-init: (var-get initiated),
      pot-admin: pot_admin,
      pot-contract: current-contract,
      pot-owner: tx-sender,
      pot-treasury: pot_treasury_address,
      funding-address: none,
      burn-block-height: burn-block-height,
    }
  )))

  (print PRE_INIT_LOG)
  
  (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-pre-init-logs log-pre-init PRE_INIT_LOG)

;; Rendezvous invariants (simnet only; Clarinet strips them from deployments).
;; They state the intended behavior from v5/security-review.md and fail on the current code.
  ;; #[env(simnet)]
  (define-map context (string-ascii 100) {called: uint})
  ;; #[env(simnet)]
  (define-private (update-context (function-name (string-ascii 100)) (called uint))
    (ok (map-set context function-name {called: called})))

  ;; V5-03: once the treasury is staked, cancel must not end the pot; the yield is only
  ;; reachable through claim-pot-reward, which a cancelled pot rejects.
  ;; #[env(simnet)]
  (define-read-only (invariant-started-pot-never-cancelled)
    (not (and (var-get pot-cancelled) (is-some (var-get lock-burn-height)))))

  ;; V5-05: a pot nobody has joined cannot be cancelled (anyone could otherwise kill it).
  ;; #[env(simnet)]
  (define-read-only (invariant-unjoined-pot-never-cancelled)
    (not (and (var-get pot-cancelled) (is-none (var-get first-user-joined)))))
