# PeakFit Sports v1.7 — Section 9 Completion

This release builds on v1.6 and implements the remaining Section 9 requirements:

- Server-side coupon validation for percentage and fixed discounts, date validity, minimum subtotal, global/per-customer usage limits and optional discount caps.
- Server-side tax, discount, shipping and final-total snapshots on orders.
- Atomic checkout with server-side price/stock revalidation and stock movement records.
- Cancellation by customer/admin only while allowed, with stock restoration and coupon redemption reversal.
- Simulated refund ledger entry for cancelled successful Sandbox Demo payments only; no real gateway is auto-refunded.
- Order confirmation notification recorded as simulated email.
- Customer invoice with browser Print / Save as PDF.
- Verified-purchase-only review submission and verified-review aggregate on product pages.

## Database upgrade

Existing v1.6 SQL Server installations must run `Project/Task7/Backend/database/sqlserver/08_section9_commerce_completion.sql` once. Do not rerun core schema, seed data or migrations 05–07.

## Configuration assumption

`TAX_RATE=0.14` is provided as an editable coursework example. Confirm the intended rate with the instructor/business. The backend computes tax from subtotal after discount, then adds shipping.

## Verification performed in package environment

- Backend JavaScript syntax check: PASS.
- Frontend JavaScript syntax check for modified storefront scripts: PASS.
- Automated tests: results are recorded in the packaging session; re-run `npm test` on the target project.
- SQL Server migration execution and live storefront workflow were not run against the team's local SQL Server from the package environment; those must be verified on the target machine.

This is a Section 9 development package, not a claim that Sections 10–12 are complete.
