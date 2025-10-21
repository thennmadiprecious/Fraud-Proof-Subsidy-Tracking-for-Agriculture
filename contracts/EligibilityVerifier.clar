(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-PROGRAM-ID u101)
(define-constant ERR-INVALID-APPLICATION-ID u102)
(define-constant ERR-INVALID-ELIGIBILITY-CRITERIA u103)
(define-constant ERR-DUPLICATE-APPLICATION u104)
(define-constant ERR-FAILED-ORACLE-VALIDATION u105)
(define-constant ERR-INVALID-APPLICANT u106)
(define-constant ERR-PROGRAM-NOT-FOUND u107)
(define-constant ERR-APPLICATION-NOT-FOUND u108)
(define-constant ERR-INVALID-TIMESTAMP u109)
(define-constant ERR-ELIGIBILITY-ALREADY-VERIFIED u110)
(define-constant ERR-INVALID-LAND-SIZE u111)
(define-constant ERR-INVALID-CROP-YIELD u112)
(define-constant ERR-INVALID-INCOME-LEVEL u113)
(define-constant ERR-INVALID-LOCATION u114)
(define-constant ERR-INVALID-SUBSIDY-AMOUNT u115)
(define-constant ERR-ORACLE-NOT-SET u116)
(define-constant ERR-INVALID-STATUS u117)
(define-constant ERR-MAX-APPLICATIONS-EXCEEDED u118)
(define-constant ERR-INVALID-VERIFICATION-THRESHOLD u119)
(define-constant ERR-INVALID-PENALTY u120)

(define-data-var oracle-principal principal tx-sender)
(define-data-var verification-threshold uint u50)
(define-data-var max-applications-per-program uint u1000)

(define-map programs
  uint
  {
    criteria-land-min: uint,
    criteria-land-max: uint,
    criteria-yield-min: uint,
    criteria-income-max: uint,
    location-required: (string-utf8 100),
    subsidy-amount: uint,
    active: bool
  }
)

(define-map applications
  { program-id: uint, applicant: principal }
  {
    application-id: uint,
    land-size: uint,
    crop-yield: uint,
    income-level: uint,
    location: (string-utf8 100),
    timestamp: uint,
    verified: bool,
    fraud-flagged: bool
  }
)

(define-map application-ids uint uint)
(define-map eligibility-status { program-id: uint, applicant: principal } bool)
(define-map fraud-history principal uint)

(define-read-only (get-program (program-id uint))
  (map-get? programs program-id)
)

(define-read-only (get-application (program-id uint) (applicant principal))
  (map-get? applications { program-id: program-id, applicant: applicant })
)

(define-read-only (get-eligibility-status (program-id uint) (applicant principal))
  (map-get? eligibility-status { program-id: program-id, applicant: applicant })
)

(define-read-only (get-fraud-count (applicant principal))
  (default-to u0 (map-get? fraud-history applicant))
)

(define-private (validate-program-id (program-id uint))
  (if (> program-id u0)
      (ok true)
      (err ERR-INVALID-PROGRAM-ID))
)

(define-private (validate-application-id (app-id uint))
  (if (> app-id u0)
      (ok true)
      (err ERR-INVALID-APPLICATION-ID))
)

(define-private (validate-land-size (size uint) (min uint) (max uint))
  (if (and (>= size min) (<= size max))
      (ok true)
      (err ERR-INVALID-LAND-SIZE))
)

(define-private (validate-crop-yield (yield uint) (min uint))
  (if (>= yield min)
      (ok true)
      (err ERR-INVALID-CROP-YIELD))
)

(define-private (validate-income-level (income uint) (max uint))
  (if (<= income max)
      (ok true)
      (err ERR-INVALID-INCOME-LEVEL))
)

(define-private (validate-location (loc (string-utf8 100)) (required (string-utf8 100)))
  (if (is-eq loc required)
      (ok true)
      (err ERR-INVALID-LOCATION))
)

(define-private (validate-subsidy-amount (amount uint))
  (if (> amount u0)
      (ok true)
      (err ERR-INVALID-SUBSIDY-AMOUNT))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-applicant (applicant principal))
  (if (not (is-eq applicant tx-sender))
      (ok true)
      (err ERR-INVALID-APPLICANT))
)

(define-private (validate-oracle (caller principal))
  (if (is-eq caller (var-get oracle-principal))
      (ok true)
      (err ERR-ORACLE-NOT-SET))
)

(define-private (check-duplicate-application (program-id uint) (applicant principal))
  (match (get-application program-id applicant)
    some-app (err ERR-DUPLICATE-APPLICATION)
    (ok true))
)

(define-public (set-oracle (new-oracle principal))
  (begin
    (asserts! (is-eq tx-sender contract-caller) (err ERR-NOT-AUTHORIZED))
    (var-set oracle-principal new-oracle)
    (ok true)
  )
)

(define-public (set-verification-threshold (new-threshold uint))
  (begin
    (asserts! (is-eq tx-sender contract-caller) (err ERR-NOT-AUTHORIZED))
    (asserts! (and (> new-threshold u0) (<= new-threshold u100)) (err ERR-INVALID-VERIFICATION-THRESHOLD))
    (var-set verification-threshold new-threshold)
    (ok true)
  )
)

(define-public (add-program (program-id uint) (land-min uint) (land-max uint) (yield-min uint) (income-max uint) (location (string-utf8 100)) (subsidy uint))
  (begin
    (try! (validate-program-id program-id))
    (try! (validate-land-size land-min u0 land-max))
    (try! (validate-crop-yield yield-min u0))
    (try! (validate-income-level u0 income-max))
    (try! (validate-location location location))
    (try! (validate-subsidy-amount subsidy))
    (asserts! (is-none (get-program program-id)) (err ERR-INVALID-PROGRAM-ID))
    (map-set programs program-id
      {
        criteria-land-min: land-min,
        criteria-land-max: land-max,
        criteria-yield-min: yield-min,
        criteria-income-max: income-max,
        location-required: location,
        subsidy-amount: subsidy,
        active: true
      }
    )
    (ok true)
  )
)

(define-public (submit-application (program-id uint) (app-id uint) (land-size uint) (crop-yield uint) (income-level uint) (location (string-utf8 100)))
  (let ((program (unwrap! (get-program program-id) (err ERR-PROGRAM-NOT-FOUND))))
    (try! (validate-application-id app-id))
    (try! (check-duplicate-application program-id tx-sender))
    (asserts! (get active program) (err ERR-INVALID-STATUS))
    (asserts! (< (len (map-get? application-ids program-id)) (var-get max-applications-per-program)) (err ERR-MAX-APPLICATIONS-EXCEEDED))
    (map-set applications { program-id: program-id, applicant: tx-sender }
      {
        application-id: app-id,
        land-size: land-size,
        crop-yield: crop-yield,
        income-level: income-level,
        location: location,
        timestamp: block-height,
        verified: false,
        fraud-flagged: false
      }
    )
    (map-set application-ids program-id app-id)
    (ok true)
  )
)

(define-public (verify-eligibility (program-id uint) (applicant principal))
  (let (
    (program (unwrap! (get-program program-id) (err ERR-PROGRAM-NOT-FOUND)))
    (application (unwrap! (get-application program-id applicant) (err ERR-APPLICATION-NOT-FOUND)))
  )
    (try! (validate-oracle tx-sender))
    (asserts! (not (get verified application)) (err ERR-ELIGIBILITY-ALREADY-VERIFIED))
    (try! (validate-land-size (get land-size application) (get criteria-land-min program) (get criteria-land-max program)))
    (try! (validate-crop-yield (get crop-yield application) (get criteria-yield-min program)))
    (try! (validate-income-level (get income-level application) (get criteria-income-max program)))
    (try! (validate-location (get location application) (get location-required program)))
    (let ((score (+ (get land-size application) (get crop-yield application))))
      (asserts! (>= score (var-get verification-threshold)) (err ERR-FAILED-ORACLE-VALIDATION))
    )
    (map-set applications { program-id: program-id, applicant: applicant }
      (merge application { verified: true })
    )
    (map-set eligibility-status { program-id: program-id, applicant: applicant } true)
    (ok true)
  )
)

(define-public (flag-fraud (program-id uint) (applicant principal))
  (let ((application (unwrap! (get-application program-id applicant) (err ERR-APPLICATION-NOT-FOUND))))
    (try! (validate-oracle tx-sender))
    (asserts! (not (get fraud-flagged application)) (err ERR-INVALID-STATUS))
    (map-set applications { program-id: program-id, applicant: applicant }
      (merge application { fraud-flagged: true, verified: false })
    )
    (map-set fraud-history applicant (+ (get-fraud-count applicant) u1))
    (ok true)
  )
)

(define-public (deactivate-program (program-id uint))
  (begin
    (asserts! (is-eq tx-sender (var-get oracle-principal)) (err ERR-NOT-AUTHORIZED))
    (let ((program (unwrap! (get-program program-id) (err ERR-PROGRAM-NOT-FOUND))))
      (map-set programs program-id (merge program { active: false }))
      (ok true)
    )
  )
)