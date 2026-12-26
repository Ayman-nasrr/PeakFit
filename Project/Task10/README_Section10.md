# Section 10 — Payment Integration & Security

## Implementation plan

- Payment methods: Cash on Delivery and Paymob hosted checkout in test mode.
- Provider keys remain environment-only. Test mode accepts only `sk_test_` and `pk_test_` credentials.
- A Paymob payment begins as `Pending`; only a verified Paymob transaction callback can change it to `Paid`, `Failed`, or `Refunded`.
- Callback HMAC verification uses SHA-512, amount/currency/integration checks, provider order-reference matching, and an idempotent SQL event ledger.
- Customers never enter card details on PeakFit pages. Paymob hosts the test checkout.
- COD orders remain Pending until staff record collection through the documented order workflow.
- A real Paymob refund must be issued in the Paymob dashboard and confirmed by its signed callback. Cancellation alone never fabricates a refund.

## Setup

1. Apply `../Task7/Backend/database/sqlserver/09_section10_payments.sql` once to an existing v1.7 database. Fresh databases use the updated base schema and seed script.
2. Copy the Paymob test Secret Key, Public Key, HMAC Secret, and card Integration ID from the Paymob dashboard into the backend `.env` fields shown in `.env.example`.
3. For a local callback demo, expose the local app through an HTTPS tunnel and set `APP_BASE_URL` to that same public tunnel origin. Open the storefront through that origin too.
4. Use test cards only. The order page reads payment state from SQL Server; redirect parameters never mark an order as paid.

## Refund and cancellation policy for the coursework demo

- Customers may cancel while an order is Pending or Processing, following the Section 9 workflow.
- COD cancellation restores stock and reverses eligible coupon use; no payment refund is recorded because COD has not been collected.
- A paid Paymob order requires an authorized admin to cancel it and issue the refund from the Paymob dashboard. The payment remains Paid until Paymob sends a valid signed refund callback. Record the provider refund reference and evidence in the admin order notes/report.
- Partial refunds are not represented by this coursework payment-state model; use full refunds only for the demo.

## Evidence still to record

- Successful and failed test-card transactions, callback verification, database rows, and one invalid-HMAC rejection.
- Screenshots for the two legal pages, payment selection, admin order/payment history, and security checks.
- Do not mark live provider evidence complete until a real sandbox credential set and public callback tunnel have been used.
