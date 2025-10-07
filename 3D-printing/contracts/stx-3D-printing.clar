;; 3D Printing IP Protection - Secure CAD File Licensing
;; This contract manages licensing of CAD files for 3D printing with IP protection

;; Constants
(define-constant contract-owner tx-sender)
(define-constant err-owner-only (err u100))
(define-constant err-not-found (err u101))
(define-constant err-already-exists (err u102))
(define-constant err-unauthorized (err u103))
(define-constant err-insufficient-payment (err u104))
(define-constant err-license-expired (err u105))
(define-constant err-max-prints-exceeded (err u106))

;; Data Variables
(define-data-var platform-fee-percentage uint u5) ;; 5% platform fee

;; Data Maps
;; Store CAD file metadata and licensing terms
(define-map cad-files
    { file-id: uint }
    {
        creator: principal,
        file-hash: (string-ascii 64),
        title: (string-utf8 100),
        description: (string-utf8 500),
        license-price: uint,
        max-prints: uint,
        royalty-percentage: uint,
        active: bool,
        total-licenses-sold: uint
    }
)

;; Track licenses purchased by users
(define-map licenses
    { file-id: uint, licensee: principal }
    {
        purchase-block: uint,
        expiry-block: uint,
        prints-remaining: uint,
        active: bool
    }
)

;; Track print usage
(define-map print-records
    { file-id: uint, licensee: principal, print-id: uint }
    {
        print-block: uint,
        verified: bool
    }
)

;; Counter for file IDs
(define-data-var next-file-id uint u1)

;; Read-only functions
(define-read-only (get-cad-file (file-id uint))
    (map-get? cad-files { file-id: file-id })
)

(define-read-only (get-license (file-id uint) (licensee principal))
    (map-get? licenses { file-id: file-id, licensee: licensee })
)

(define-read-only (get-print-record (file-id uint) (licensee principal) (print-id uint))
    (map-get? print-records { file-id: file-id, licensee: licensee, print-id: print-id })
)

(define-read-only (get-platform-fee-percentage)
    (ok (var-get platform-fee-percentage))
)

(define-read-only (check-license-valid (file-id uint) (licensee principal))
    (let (
        (license-data (unwrap! (get-license file-id licensee) (err err-not-found)))
    )
        (ok (and 
            (get active license-data)
            (> (get prints-remaining license-data) u0)
            (< stacks-block-height (get expiry-block license-data))
        ))
    )
)

;; Public functions
;; Register a new CAD file for licensing
(define-public (register-cad-file 
    (file-hash (string-ascii 64))
    (title (string-utf8 100))
    (description (string-utf8 500))
    (license-price uint)
    (max-prints uint)
    (royalty-percentage uint)
)
    (let (
        (file-id (var-get next-file-id))
    )
        (asserts! (<= royalty-percentage u50) (err u107)) ;; Max 50% royalty
        (map-set cad-files
            { file-id: file-id }
            {
                creator: tx-sender,
                file-hash: file-hash,
                title: title,
                description: description,
                license-price: license-price,
                max-prints: max-prints,
                royalty-percentage: royalty-percentage,
                active: true,
                total-licenses-sold: u0
            }
        )
        (var-set next-file-id (+ file-id u1))
        (ok file-id)
    )
)

;; Purchase a license to print a CAD file
(define-public (purchase-license (file-id uint) (duration-blocks uint))
    (let (
        (file-data (unwrap! (get-cad-file file-id) err-not-found))
        (license-price (get license-price file-data))
        (creator (get creator file-data))
        (platform-fee (/ (* license-price (var-get platform-fee-percentage)) u100))
        (creator-payment (- license-price platform-fee))
    )
        (asserts! (get active file-data) err-unauthorized)
        
        ;; Transfer payment
        (try! (stx-transfer? license-price tx-sender (as-contract tx-sender)))
        (try! (as-contract (stx-transfer? creator-payment tx-sender creator)))
        
        ;; Create license
        (map-set licenses
            { file-id: file-id, licensee: tx-sender }
            {
                purchase-block: stacks-block-height,
                expiry-block: (+ stacks-block-height duration-blocks),
                prints-remaining: (get max-prints file-data),
                active: true
            }
        )
        
        ;; Update total licenses sold
        (map-set cad-files
            { file-id: file-id }
            (merge file-data { total-licenses-sold: (+ (get total-licenses-sold file-data) u1) })
        )
        
        (ok true)
    )
)

;; Record a print usage
(define-public (record-print (file-id uint) (print-id uint))
    (let (
        (license-data (unwrap! (get-license file-id tx-sender) err-not-found))
        (file-data (unwrap! (get-cad-file file-id) err-not-found))
        (prints-left (get prints-remaining license-data))
    )
        (asserts! (get active license-data) err-unauthorized)
        (asserts! (< stacks-block-height (get expiry-block license-data)) err-license-expired)
        (asserts! (> prints-left u0) err-max-prints-exceeded)
        
        ;; Record the print
        (map-set print-records
            { file-id: file-id, licensee: tx-sender, print-id: print-id }
            {
                print-block: stacks-block-height,
                verified: true
            }
        )
        
        ;; Decrease prints remaining
        (map-set licenses
            { file-id: file-id, licensee: tx-sender }
            (merge license-data { prints-remaining: (- prints-left u1) })
        )
        
        (ok true)
    )
)

;; Update CAD file status
(define-public (toggle-file-status (file-id uint))
    (let (
        (file-data (unwrap! (get-cad-file file-id) err-not-found))
    )
        (asserts! (is-eq tx-sender (get creator file-data)) err-owner-only)
        (map-set cad-files
            { file-id: file-id }
            (merge file-data { active: (not (get active file-data)) })
        )
        (ok true)
    )
)

;; Update platform fee (only contract owner)
(define-public (update-platform-fee (new-fee uint))
    (begin
        (asserts! (is-eq tx-sender contract-owner) err-owner-only)
        (asserts! (<= new-fee u20) (err u108)) ;; Max 20% fee
        (var-set platform-fee-percentage new-fee)
        (ok true)
    )
)

;; Transfer license to another user
(define-public (transfer-license (file-id uint) (new-licensee principal))
    (let (
        (license-data (unwrap! (get-license file-id tx-sender) err-not-found))
    )
        (asserts! (get active license-data) err-unauthorized)
        
        ;; Remove old license
        (map-delete licenses { file-id: file-id, licensee: tx-sender })
        
        ;; Create new license for recipient
        (map-set licenses
            { file-id: file-id, licensee: new-licensee }
            license-data
        )
        
        (ok true)
    )
)