;; SIP-009 NFT trait (published as SP14DBTEASD6ZMWPC2AP2DFCPGJP99Q7G1420ER42.nft-trait)
(define-trait nft-trait
  (
    (get-last-token-id () (response uint uint))
    (get-token-uri (uint) (response (optional (string-ascii 256)) uint))
    (get-owner (uint) (response (optional principal) uint))
    (transfer (uint principal principal) (response bool uint))
  )
)
