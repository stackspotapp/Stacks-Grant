;; title: stackspots-sponsor
;; version: 0.1.0
;; summary: Stackspots Sponsor Contract
;; description: This contract is used to sponsor the Stackspots platform.

;; traits
  (impl-trait 'SP2PABAF9FTAJYNFZH93XENAJ8FVY99RRM50D2JG9.nft-trait.nft-trait)
  (impl-trait 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-sponsor-trait.stackspot-sponsor-trait)
  (use-trait stackspot-pots-trait 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-pots-trait.stackspot-pots-trait)
;; ================================

;; token definitions
  (define-non-fungible-token pot-ticket uint)
;; ================================

;; constants
  ;; errors
    (define-constant err_insufficient_sponsor_balance (err u1301))
    (define-constant err_not_platform_sponsor_contract (err u1302))
    (define-constant err_not_found (err u404))
    (define-constant err_not-authorized (err u1304))
    (define-constant err-not-sufficient-stake-cycles (err u1304))
    (define-constant err_try_again_after_prepare_start (err u1305))
    (define-constant err-not-allowed-contract-hash (err u1305))
    (define-constant err_already_initialized (err u1305))
    (define-constant err_locked (err u1306))
    (define-constant err_duplicate_ticket (err u1307))

    ;; Fastpool: "A staker tried to claim rewards, but they had none available"
    ;; PoX-5: distribution already computed for this window
      (define-constant FASTPOOL_ERR_NO_CLAIMABLE_REWARDS u1001)
      (define-constant POX5_ERR_DISTRIBUTION_ALREADY_COMPUTED u30)
    ;; ---
  ;; data constants vars
    (define-constant sponsorer tx-sender)
    (define-constant stake-amount u40000000)
    (define-constant signer 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool)
    (define-constant rule-sets-count u3)

    (define-constant pox-data (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 get-pox-info))
    (define-constant pox-details (unwrap! pox-data err_not_found))

  ;; data variables
    (define-data-var lock-burn-height (optional uint) none)
    (define-data-var num-cycles uint u10)
  
  (define-data-var initialized bool false)
;; ================================

;; data maps
  (define-map rule-set uint {label: (string-ascii 255), state:bool, required: uint, score: uint})

  ;; Reward cycles map
    (define-map reward-cycles uint uint)

  ;; Sponsor reward accounting (V5-01). A pot holds at most one ticket; a ticket's
  ;; entitlement is fixed at its first claim and paid out at most once in total.
    (define-map ticket-of-pot principal uint)
    (define-map ticket-entitlement uint uint)
    (define-map ticket-paid uint uint)
    (define-data-var tickets-issued uint u0)
    (define-data-var total-entitled uint u0)
    (define-data-var total-paid uint u0)
    (define-data-var total-pulled uint u0)
;; ================================

;; public functions
  (define-public (sponsor-platform (amount uint) (cycles uint) (logo-url (string-ascii 256)) (description (string-ascii 256)) (rule-list (list 3 {label: (string-ascii 255), state: bool, required: uint, score: uint}))) 
    (let
      (
        (is-staking (> (get locked (stx-account current-contract)) u0))
        (prepare-window (get prepare-start (unwrap! (get-pool-config (default-to burn-block-height (var-get lock-burn-height))) err_not_found)))        
      ) 
        (asserts! (< burn-block-height prepare-window) err_try_again_after_prepare_start)
        (asserts! (>= amount (get-minimum-sponsor-amount)) err_insufficient_sponsor_balance)
        (asserts! (> cycles u0) err-not-sufficient-stake-cycles)

        ;; validate the sponsor contract is allowed to sponsor
        (try! (stx-transfer-memo? amount tx-sender current-contract (unwrap! (to-consensus-buff? "sponsor amount transferred") err_not_found)))
        (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspots verify-sponsorer-contract current-contract))
        
        ;; stake or stake-update in pox-5
        (if is-staking
          (begin
            (try! (as-contract? ((with-staking amount)) (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 stake-update signer signer cycles amount none))))
            true        
          )
          (begin
            (try! (as-contract? ((with-staking amount)) (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 stake signer amount cycles burn-block-height none))))
            true
          )
        )

        ;; update rule-set
        (try! (init-rules rule-list))

        ;; set num-cycles
        (var-set num-cycles cycles)
        (var-set lock-burn-height (some burn-block-height))

        ;; Action log (stackspots)
        (let 
          (
            (reward-cycle (record-reward-cycles))
            (payload (unwrap! (to-consensus-buff? {
              event: "sponsor-platform",
              amount: amount,
              cycles: cycles,
              logo-url: logo-url,
              description: description,
              rule-list: rule-list,
              sponsor: tx-sender,
              sponsor-contract: current-contract,
              burn-block-height: burn-block-height,
              reward-cycles: reward-cycle,
              signer: 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool,
              pox: 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5,
            }) err_not_found))
          )
          (print payload)
          (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspots log-sponsor-platform payload))          
        )

        (ok true)
    )
  )

  ;; Pay a pot its sponsor reward. The pot must be the caller and the holder of its
  ;; ticket. The entitlement is the validated rule score at the first claim; later
  ;; claims only pay what is still owed, so repeated claims cannot drain the pool.
  (define-public (claim-sponsor-reward (pot-contract <stackspot-pots-trait>) (ticket-id uint))
    (let 
      (
        (pot (contract-of pot-contract))
        (caller-check_ (asserts! (is-eq pot contract-caller) err_not-authorized))
        (hash-check_ (asserts! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspots is-contract-allowed-hash pot) err-not-allowed-contract-hash))
        (owner-check_ (asserts! (is-eq (nft-get-owner? pot-ticket ticket-id) (some pot)) err-not-token-owner))
        (ticket-check_ (asserts! (is-eq (map-get? ticket-of-pot pot) (some ticket-id)) err-not-token-owner))
        (rewards-cycle (get-reward-cycles))
        (pulled-rewards (try! (pull-pool-rewards rewards-cycle)))
        (sbtc-yield (unwrap-panic (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sbtc-token get-balance current-contract)))
        (is-locked (> (get locked (stx-account current-contract)) u0))
        (memo (to-consensus-buff? "claim-sponsor-reward"))
        (first-claim (is-none (map-get? ticket-entitlement ticket-id)))
        (entitlement (match (map-get? ticket-entitlement ticket-id)
          fixed fixed
          (unwrap-panic (get-total-validated-rule-score pot-contract))))
        (already-paid (default-to u0 (map-get? ticket-paid ticket-id)))
        ;; already-paid <= entitlement always holds (see invariant-ticket-paid-within-entitlement)
        (remaining (- entitlement already-paid))
        (reward-amount (if (<= remaining sbtc-yield) remaining sbtc-yield))
        (sponsored-amount (stx-get-balance current-contract))
      )
      (var-set total-pulled (+ (var-get total-pulled) (get reward pulled-rewards)))

      ;; Fix this ticket's entitlement on its first claim
      (and first-claim
        (begin
          (map-set ticket-entitlement ticket-id entitlement)
          (var-set total-entitled (+ (var-get total-entitled) entitlement))
        )
      )

      ;; Pay only the part of the entitlement that is still owed
      (if (> reward-amount u0)
        (begin
          (try! (as-contract? ((with-ft 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sbtc-token "sbtc-token" reward-amount)) (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sbtc-token transfer reward-amount current-contract pot memo))))
          (map-set ticket-paid ticket-id (+ already-paid reward-amount))
          (var-set total-paid (+ (var-get total-paid) reward-amount))
          true
        )
        false
      )

      ;; transfer sponsored amount to sponsorer if un-locked
      (if (and (not is-locked) (> sponsored-amount u0))
        (try! (as-contract? ((with-stx sponsored-amount)) (try! (stx-transfer-memo? sponsored-amount current-contract sponsorer (unwrap! memo err_not_found)))))
        false
      )

      (print {
        event: "claim-sponsor-reward",
        ticket-id: ticket-id,
        ticket-owner: pot,
        entitlement: entitlement,
        paid-before: already-paid,
        reward-amount: reward-amount,
        total-reward-pool: sbtc-yield,
        pot-contract: pot,
        burn-block-height: burn-block-height,
        pulled-rewards: pulled-rewards,
        rewards-cycle: rewards-cycle,
      })
      
      (ok true)
    )
  )  

  (define-public (sponsor-event (pot-contract <stackspot-pots-trait>)) 
    (begin
      ;; validate the calling pot is the contract being sponsored
      ;; validate the sponsor contract is allowed to sponsor events
      (asserts! (is-eq contract-caller (contract-of pot-contract)) err_not-authorized)
      (asserts! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspots is-contract-allowed-hash contract-caller) err_not-authorized)
      ;; one ticket per pot (a pot listing the same sponsor twice is rejected)
      (asserts! (is-none (map-get? ticket-of-pot contract-caller)) err_duplicate_ticket)

      (let
        (
          (pot-details (unwrap-panic (contract-call? pot-contract get-pot-details)))
          (ticket-id (try! (mint contract-caller)))
        )
        (map-set ticket-of-pot contract-caller ticket-id)
        (var-set tickets-issued (+ (var-get tickets-issued) u1))
        ;; log the sponsor event
        (print (unwrap! (to-consensus-buff? {
          event: "sponsor-event", 
          ticket-id: ticket-id, 
          pot-contract: (contract-of pot-contract), 
          pot-details: pot-details,
          burn-block-height: burn-block-height,
        }) err_not_found))
        
        (ok ticket-id)
      )
    )
  )

  (define-public (withdraw-principal (amount uint)) 
    (let
      (
        (withdrawable-amount (get unlocked (stx-account current-contract)))
        (is-locked (> (get locked (stx-account current-contract)) u0))
        (memo (to-consensus-buff? "withdraw-principal"))
      )
      (asserts! (is-eq tx-sender sponsorer) err_not-authorized)
      (asserts! (not is-locked) err_locked)
      (asserts! (>= withdrawable-amount amount) err_insufficient_sponsor_balance)
      (try! (as-contract? ((with-stx amount)) (try! (stx-transfer-memo? amount current-contract sponsorer (unwrap! memo err_not_found)))))

      (print {
        event: "withdraw-principal",
        amount: amount,
        withdrawable-amount: withdrawable-amount,
        is-locked: is-locked,
        sponsor: tx-sender,
        sponsor-contract: current-contract,
        burn-block-height: burn-block-height,
      })

      (ok true)
    )
  )

  (define-public (extend-sponsor-platform (cycles uint))
    (let
      (
        (extendable-stake-amount (get unlocked (stx-account current-contract)))
        (is-locked (> (get locked (stx-account current-contract)) u0))
      )
      (asserts! (is-eq tx-sender sponsorer) err_not-authorized)
      (asserts! (not is-locked) err_locked)
      (asserts! (> extendable-stake-amount u0) err_insufficient_sponsor_balance)

      ;; stake or stake-update in pox-5
        (if is-locked
          (begin
            (try! (as-contract? ((with-staking extendable-stake-amount)) (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 stake-update signer signer cycles extendable-stake-amount none))))
            true        
          )
          (begin
            (try! (as-contract? ((with-staking extendable-stake-amount)) (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 stake signer extendable-stake-amount cycles burn-block-height none))))
            true
          )
        )


        (print {
          event: "extend-sponsor-platform",
          cycles: cycles,
          extendable-stake-amount: extendable-stake-amount,
          is-locked: is-locked,
          sponsor: tx-sender,
          sponsor-contract: current-contract,
          burn-block-height: burn-block-height,
        })

      (ok true)
    )
  )
;; ================================

;; private helper functions
  (define-private (get-rule (index uint)) (map-get? rule-set index))

  (define-private (get-rule-score (index uint)) (if (default-to false (get state (get-rule index))) (default-to u0 (get score (get-rule index))) u0))

  (define-private (add-score (score uint) (total uint)) (+ total score))

  (define-private (update-rule-loop (rule-values {label: (string-ascii 255), state: bool, required: uint, score: uint}) (index uint)) 
    (begin
      (map-set rule-set index rule-values)
      (+ index u1)
    )
  )

  (define-private (get-total-validated-rule-score (pot-contract <stackspot-pots-trait>)) 
    (let 
      (
        (generated-list (default-to (list ) (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-vrf generate-list u0 rule-sets-count)))
        (rule-set-list (map get-rule-score generated-list))
      )
      (ok 
        (fold add-score 
          (list 
            (if (check-rule-0 pot-contract) (unwrap! (element-at? rule-set-list u0) err_not_found) u0)
            (if (check-rule-1 pot-contract) (unwrap! (element-at? rule-set-list u1) err_not_found) u0)
            (if (check-rule-2 pot-contract) (unwrap! (element-at? rule-set-list u2) err_not_found) u0)
          )        
          u0
        )
      )
    )
  )

  (define-private (init-rules (values (list 3 {label: (string-ascii 255), state: bool, required: uint, score: uint}))) 
    (begin
      (asserts! (not (var-get initialized)) err_already_initialized)
      (asserts! (is-eq tx-sender sponsorer) err_not-authorized)

      (fold update-rule-loop values u0)
      
      (ok true)
    )
  )
  (define-private (get-reward-cycle-by-index (index uint)) 
    (unwrap-panic (map-get? reward-cycles index))
  )

  ;; Record consecutive reward cycles: current+1 .. current+n
  (define-private (record-reward-cycles-helper (index uint) (prev-cycle uint))
    (let ((cycle (+ prev-cycle u1)))
      (map-set reward-cycles index cycle)
      cycle
    )
  )

  (define-private (record-reward-cycles)
    (let (
        (current-cycle (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 current-pox-reward-cycle))
        (record-range (unwrap-panic (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-vrf generate-list u0 (var-get num-cycles))))
      )
      (fold record-reward-cycles-helper record-range current-cycle)
      (get-reward-cycles)
    )
  )

  ;; Crystallize Fastpool signer rewards, settle this staker share, then pay sBTC here.
  ;; sim-pox-5.claim-rewards is signer-only (Fastpool). This contract must call fastpool.claim-rewards.
  ;; fastpool.payout requires pending from settle-staker-rewards; payout alone is err u1016.
  (define-private (settle-pool-reward (reward-cycle uint) (res (response {success: bool, reward: uint, fee: uint} uint)))
    (let
      (
        (prior (try! res))
        (signer-earned (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sim-pox-5 get-earned 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool reward-cycle none))
      )
      (if (> signer-earned u0)
        (is-ok (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool claim-rewards (list) reward-cycle))
        false
      )
      (let
        (
          (pot-earned (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool get-earned-staker-rewards current-contract reward-cycle none))
          (staker-earned (get earned pot-earned))
          (fee (get fees pot-earned))
        )
        (and (> staker-earned u0) (is-ok (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool settle-staker-rewards current-contract reward-cycle none)))
        (ok {success: true, reward: (get reward prior), fee: (+ (get fee prior) fee)})
      )
    )
  )

  ;; Settle all cycles, then collect everything Fastpool owes this contract. Anyone can settle a cycle
  ;; without paying it out, so pending rewards are collected in any case (V5-13).
  (define-private (pull-pool-rewards (cycles (list 100 uint)))
    (let (
        (settled (try! (fold settle-pool-reward cycles (ok {success: true, reward: u0, fee: u0}))))
        (pending (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool get-pending-payout current-contract))
      )
      (and (> pending u0) (> (get amount (try! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.fastpool payout current-contract))) u0))
      (ok (merge settled {reward: pending}))
    )
  )

;; ================================

;; rules check functions
  ;; rule-0: checkes if pot balance meets the required amount for sponsore rewards
  ;; pot-value is the staked amount. The pot's own STX balance is 0 while the STX is locked and after it was returned (V5-14)
  (define-private (check-rule-0 (pot-contract <stackspot-pots-trait>)) (and (>= (get pot-value (unwrap! (contract-call? pot-contract get-pot-details) false)) (default-to u0 (get required (get-rule u0)))) (default-to false (get state (get-rule u0)))))
  ;; rule-1: checkes if pot participants meets the required number for sponsore rewards
  (define-private (check-rule-1 (pot-contract <stackspot-pots-trait>)) (and (>= (get pot-participants-count (unwrap! (contract-call? pot-contract get-pot-details) false)) (default-to u0 (get required (get-rule u1)))) (default-to false (get state (get-rule u1)))))
  ;; rule-2: checkes if pot started before the required time window for sponsore rewards
  (define-private (check-rule-2 (pot-contract <stackspot-pots-trait>)) (and (<= (get pot-lock-burn-height (unwrap! (contract-call? pot-contract get-pot-details) false)) (default-to u0 (get required (get-rule u2)))) (default-to false (get state (get-rule u2)))))
;; ================================

;; read only functions
  (define-read-only (get-pool-config (height uint))
    (let (
        (first (get first-burnchain-block-height pox-details))
        (cycle-len (get reward-cycle-length pox-details))
        (prepare-len (get prepare-cycle-length pox-details))
        (cycle (/ (- height first) cycle-len))
        ;; Next reward-cycle boundary after lock (join / prepare window)
        (next-cycle-start (+ first (* (+ cycle u1) cycle-len)))
        ;; PoX-5 unlock height = start of cycle (lock-cycle + 1 + staked-cycles)
        (n (if (is-eq (var-get num-cycles) u0) u1 (var-get num-cycles)))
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

  (define-read-only (get-minimum-sponsor-amount) 
    (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspots get-minimum-sponsor-amount)
  )

  (define-read-only (get-rule-sets) 
    (let 
      (
        (generated-list (default-to (list ) (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-vrf generate-list u0 rule-sets-count)))
        (rule-set-list (map get-rule generated-list))
      )
      (ok rule-set-list)
    )
  )

  (define-read-only (get-total-rule-score) 
    (let 
      (
        (generated-list (default-to (list ) (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-vrf generate-list u0 rule-sets-count)))
        (rule-set-list (map get-rule-score generated-list))
      )
      (ok (fold add-score rule-set-list u0))
    )
  )

  (define-read-only (get-sponsor-details (values {balance: uint, participant-count: uint, lock-burn-height: uint})) 
    (ok {
      available-reward-pool: (unwrap! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sbtc-token get-balance current-contract) err_not_found),
      is-locked: (> (get locked (stx-account current-contract)) u0),
      sponsored-amount-ustx: (if (> (stx-get-balance current-contract) u0) (get unlocked (stx-account current-contract)) (get locked (stx-account current-contract))),
      rules: (get-rule-sets),
      sponsor: sponsorer,
      contract: current-contract,
      rules-score: (get-total-rule-scored values)
    })
  )

  (define-read-only (get-total-rule-scored (values {balance: uint, participant-count: uint, lock-burn-height: uint})) 
    (let 
      (
        (balance (get balance values))
        (participant-count (get participant-count values))
        (locked-burn-height (get lock-burn-height values))
      ) 
      (fold add-score (list 
        (if (>= balance (default-to u0 (get required (get-rule u0)))) (get-rule-score u0) u0)
        (if (>= participant-count (default-to u0 (get required (get-rule u1)))) (get-rule-score u1) u0)
        (if (< locked-burn-height (default-to u0 (get required (get-rule u2)))) (get-rule-score u2) u0)
      ) u0)
    )
  )

  (define-read-only (get-reward-cycles) 
    (let ((range (unwrap-panic (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-vrf generate-list u0 (var-get num-cycles)))))
      (map get-reward-cycle-by-index range)
    )
  )
;; ================================

;; NFT logics
;; ================================
  ;; constants
    (define-constant contract-owner tx-sender)
    (define-constant err-owner-only (err u100))
    (define-constant err-not-token-owner (err u101))
  ;; Data vars
    (define-data-var last-token-id uint u0)

  ;; Read only function
    (define-read-only (get-last-token-id)
      (ok (var-get last-token-id))
    )
    (define-read-only (get-token-uri (token-id uint))
      (ok (some "https://stackspot.app/metadata.json"))
    )
    (define-read-only (get-owner (token-id uint))
      (ok (nft-get-owner? pot-ticket token-id))
    )

  ;; Public function
    (define-public (transfer (token-id uint) (sender principal) (recipient principal))
      (begin
        (asserts! false err-not-token-owner)
        (nft-transfer? pot-ticket token-id sender recipient)
      )
    )

    (define-private (mint (recipient principal))
      (let
        (
          (token-id (+ (var-get last-token-id) u1))
        )
        (asserts! (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspots is-contract-allowed-hash recipient) err_not-authorized)
        (asserts! (is-eq tx-sender recipient) err-owner-only)
        
        (try! (nft-mint? pot-ticket token-id recipient))
        (var-set last-token-id token-id)
        (ok token-id)
      )
    )
;; ================================

;; Rendezvous invariants and properties (simnet only; Clarinet strips them from deployments)
  ;; #[env(simnet)]
  (define-map context (string-ascii 100) {called: uint})
  ;; #[env(simnet)]
  (define-private (update-context (function-name (string-ascii 100)) (called uint))
    (ok (map-set context function-name {called: called})))

  ;; V5-01: the sponsor never pays out more than it promised to the tickets that claimed.
  ;; #[env(simnet)]
  (define-read-only (invariant-paid-within-entitlement)
    (<= (var-get total-paid) (var-get total-entitled)))

  ;; #[env(simnet)]
  (define-private (ticket-within-entitlement (id uint) (ok-so-far bool))
    (and ok-so-far
      (<= (default-to u0 (map-get? ticket-paid id)) (default-to u0 (map-get? ticket-entitlement id)))))

  ;; V5-01, per ticket: paid(t) <= entitlement(t) for ticket ids 0..99.
  ;; #[env(simnet)]
  (define-read-only (invariant-ticket-paid-within-entitlement)
    (fold ticket-within-entitlement
      (unwrap-panic (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.stackspot-vrf generate-list u0 u100))
      true))

  ;; Every ticket belongs to exactly one pot (no stray mints, no second ticket per pot).
  ;; #[env(simnet)]
  (define-read-only (invariant-one-ticket-per-pot)
    (is-eq (var-get last-token-id) (var-get tickets-issued)))

  ;; sBTC only leaves through ticket payouts: balance + paid >= pulled.
  ;; #[env(simnet)]
  (define-read-only (invariant-sbtc-backs-pulled-rewards)
    (>= (+ (unwrap-panic (contract-call? 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.sbtc-token get-balance current-contract)) (var-get total-paid))
        (var-get total-pulled)))

