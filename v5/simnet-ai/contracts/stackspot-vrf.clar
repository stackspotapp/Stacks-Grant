;; title: stackspots-vrf
;; version: 1.0.0
;; summary: VRF + index helpers for stackspots pots
;; description: Random uint from stacks block hash; generate-list for participant enumeration.

(define-constant ERR_NOT_FOUND (err u1001))

;; Read the on-chain stacks block header-hash and turn the lower 16 bytes into a uint
(define-read-only (get-random-uint-at-block (height uint))
  (let (
      (stacks-block-hash (unwrap! (get-stacks-block-info? header-hash (- height u1)) ERR_NOT_FOUND))
      (senders-principal-hash (unwrap! (to-consensus-buff? tx-sender) ERR_NOT_FOUND))
      (merged-buff (concat stacks-block-hash senders-principal-hash))
      (merged-sha256 (sha256 merged-buff))
      (higher-16-le-sha256 (higher-16-le merged-sha256))
      (uint-higher-16-le-sha256 (buff-to-uint-le higher-16-le-sha256))
    )
    (print {
      stacks-block-hash: stacks-block-hash,
      senders-principal-hash: senders-principal-hash,
      merged-buff: merged-buff,
      merged-sha256: merged-sha256,
      higher-16-le-sha256: higher-16-le-sha256,
    })
    (ok uint-higher-16-le-sha256)
  )
)

;;;;  UTILITIES

;;;;  Convert the lower 16 bytes of a buff into a little-endian uint.
(define-read-only (higher-16-le (input (buff 32)))
  (unwrap-panic (as-max-len? (unwrap-panic (slice? input u16 u32)) u16))
)

(define-constant LIST_UINT (list
  u0 u1 u2 u3 u4 u5 u6 u7 u8 u9 u10 u11 u12 u13 u14 u15 u16 u17 u18 u19 u20
  u21 u22 u23 u24 u25 u26 u27 u28 u29 u30 u31 u32 u33 u34 u35 u36 u37 u38
  u39 u40 u41 u42 u43 u44 u45 u46 u47 u48 u49 u50 u51 u52 u53 u54 u55 u56
  u57 u58 u59 u60 u61 u62 u63 u64 u65 u66 u67 u68 u69 u70 u71 u72 u73 u74
  u75 u76 u77 u78 u79 u80 u81 u82 u83 u84 u85 u86 u87 u88 u89 u90 u91 u92
  u93 u94 u95 u96 u97 u98 u99
))
(define-read-only (generate-list
    (start uint)
    (length uint)
  )
  (slice? LIST_UINT start length)
)


;; Rendezvous property (simnet only). V5-02: the jackpot draw must not depend on who
;; submits the claim. Compares the value seen by the caller with the value seen when
;; the vrf contract itself is tx-sender; fails on the current seed (header-hash ++ tx-sender).
;; #[env(simnet)]
(define-private (test-random-uint-ignores-sender (raw uint))
  (let (
      (height (+ u1 (mod raw stacks-block-height)))
      (as-caller (try! (get-random-uint-at-block height)))
      (as-other (unwrap! (as-contract? () (unwrap-panic (get-random-uint-at-block height))) (err u9001)))
    )
    (asserts! (is-eq as-caller as-other) (err u9000))
    (ok true)))
