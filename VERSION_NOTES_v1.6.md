# PeakFit Sports — Version 1.6

## Customer experience
- Separate customer and administrator sign-in pages and server-side sessions.
- Customer account, saved addresses, order history, order detail and timestamped status tracking.
- Order history and order-detail APIs are scoped to the authenticated customer ID.
- Address records used by an order cannot be edited or removed, preserving the shipping details in historical orders.

## Operations
- Admin order list, filter, detail and controlled status transitions with a status-history record.
- Existing cart, checkout, stock movement, order confirmation and payment demonstration retained.

## Security hardening
- Role-specific HttpOnly cookies, auth-version revocation, same-origin mutation checks, request limits, CSP, no-store for protected pages/API, output masking by admin permission, generic production errors, reset-token hashing/expiry/one-time use and safe image processing.
- Direct dependency versions updated for reviewed advisories; runtime baseline Node.js 24.23.0 or later in the supported 24.x/26.x range. Recheck the newest Node security patch and run `npm run security:check` before public production release.

## Database
- Existing SQL Server deployments: run `database/sqlserver/07_order_status_history.sql` once. The original schema, seed data, 05 and 06 migrations must not be rerun on an existing database.

## Verification
- `npm run check`: PASS.
- JavaScript syntax check across Task5 storefront and Task7 backend: PASS.
- `npm test`: 50/50 PASS.
- SQL Server runtime verification and live browser smoke testing must be performed against the deployment environment.
- Full npm audit could not be completed in the packaging environment because the npm registry was unreachable. CI runs the production audit step.
- Deployment assets are provided; this package has not been deployed to a public host.
