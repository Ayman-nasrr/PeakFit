# PeakFit Sports — Section 7: Back-End I

**Authentication, Authorization & Customer Account**

## Section 7 deliverables

| ID | Deliverable | Implementation in this project |
|---|---|---|
| D1 | Database connection | Express API connects to the `PeakFit_Sports` Microsoft SQL Server database through the `mssql` Node.js driver. Credentials are loaded from `Task7/Backend/.env`. |
| D2 | Authentication | Customer register/login/logout, admin login, forgot password and password reset. Passwords use bcrypt hashes; expiring JWTs are stored in HttpOnly cookies. Reset links are random, hashed in the database, single-use and time-limited. |
| D3 | Authorization | Anonymous visitors are Guests, registered shoppers are Customers, and back-office users are Admins. Every customer/admin API checks the token and active database record on the server. |
| D4 | Customer account | Edit name/email/phone, change password, add/edit/delete addresses and set the default address. The `/account` page is served only to an authenticated Customer. |
| D5 | Secure data access | Server-side validation, parameterized SQL statements, password hashing, rate-limited authentication endpoints, safe error responses and `.env` exclusion from Git. |

## Technology choice

The storefront remains plain HTML, CSS and JavaScript. The integrated Sections 7–9 backend now uses **Node.js + Express + Microsoft SQL Server**. The original Section 2 MySQL scripts are retained as the original course deliverable; use the converted SQL Server scripts in `Backend/database/sqlserver/` for this integrated SQL Server edition.

## Setup

For a fresh SQL Server database, open SSMS and execute these files in order:

1. `Task7/Backend/database/sqlserver/00_create_database.sql`
2. `Task7/Backend/database/sqlserver/01_schema.sql`
3. `Task7/Backend/database/sqlserver/02_seed_data.sql`
4. `Task7/Backend/database/sqlserver/05_cart_variant_support.sql`
5. `Task7/Backend/database/sqlserver/06_order_variant_checkout_support.sql`
6. `Task7/Backend/database/sqlserver/07_order_status_history.sql`
7. `Task7/Backend/database/sqlserver/08_section9_commerce_completion.sql`

If the `PeakFit_Sports` database and sample data have already been created, **do not rerun the schema or seed scripts**. Run `05_cart_variant_support.sql` only if the cart-variant upgrade has not already been applied, then run migrations `06`, `07` and `08` once in that order for checkout, order history and Section 9 commerce features. For a v1.6 database where 05–07 are already applied, run only `08_section9_commerce_completion.sql`. Use `04_verify_database.sql` to inspect the base database tables and row counts.

Configure SQL Server Express with TCP/IP enabled and static port `14330`, enable Mixed Mode authentication, restart the SQL Server service, and create the `peakfit_app` SQL login/database user with `db_datareader` and `db_datawriter` membership. A first-time login template is supplied at `Backend/database/sqlserver/03_create_app_login.template.sql`.

Open `Task7/Backend`, copy `.env.example` to `.env`, set the password for `peakfit_app`, set a private `JWT_SECRET` of at least 32 characters, and set strong `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` values. Then run:

```bash
npm install
npm run check
npm test
npm run db:check
npm run create-admin
npm run dev
```

Open `http://localhost:3000/` for the storefront, `http://localhost:3000/account` for the protected customer account, `http://localhost:3000/my-orders` for customer order history, or `http://localhost:3000/admin/login` for the admin login. Checkout is at `/checkout.html`; invoices are at `/invoice.html?orderId=...`.

The file `Backend/migrations/007_008_backend_extensions.sql` is the retained **MySQL-only historical migration**. Do not execute it in SSMS; the SQL Server database scripts are in `Backend/database/sqlserver/`.

## Password reset demonstration

The course brief allows email **or a simulated reset**. This implementation uses the simulated option so an SMTP account is not required:

1. Open `forgot-password.html` and submit a customer email.
2. Read the simulated email and its reset URL in the backend terminal.
3. Open that URL and set a new password.
4. The token expires after `RESET_TOKEN_MINUTES` (30 minutes by default), is stored as a SHA-256 hash and can be used once only.

The API intentionally returns the same message whether or not an active customer exists for the submitted email.

## Important endpoints

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Guest |
| POST | `/api/auth/login` | Guest |
| POST | `/api/auth/logout` | Any role |
| POST | `/api/auth/forgot-password` | Guest |
| POST | `/api/auth/reset-password` | Guest with valid reset token |
| POST | `/api/auth/admin/login` | Guest |
| GET | `/api/auth/me` | Customer or Admin |
| GET/PATCH | `/api/account/profile` | Customer |
| GET | `/api/account/checkout` | Customer |
| POST | `/api/account/checkout/quote` | Customer |
| POST | `/api/account/orders` | Customer |
| GET | `/api/account/orders` | Owner Customer only |
| POST | `/api/account/orders/:id/cancel` | Owner Customer only (Pending/Processing) |
| GET | `/api/account/products/:id/review-eligibility` | Customer |
| POST | `/api/account/products/:id/reviews` | Delivered buyer only |
| GET | `/api/account/orders/:id` | Owner Customer only |
| GET/DELETE | `/api/account/cart` | Customer |
| POST | `/api/account/cart/items` | Customer |
| POST | `/api/account/cart/merge` | Customer |
| PATCH/DELETE | `/api/account/cart/items/:variantId` | Customer |
| POST | `/api/account/change-password` | Customer |
| GET/POST | `/api/account/addresses` | Customer |
| PATCH/DELETE | `/api/account/addresses/:id` | Owner Customer only |
| PATCH | `/api/account/addresses/:id/default` | Owner Customer only |
| GET | `/api/catalog/products` | Guest, Customer or Admin |

## Security notes

- JWT access tokens expire after `JWT_EXPIRES_IN` (2 hours by default) and are held in an HttpOnly, SameSite=Lax cookie.
- `auth_version` invalidates existing tokens after password reset/change or an administrator password refresh.
- The server checks current account activation and role on protected requests; hiding a button in the browser is not authorization.
- Customer address queries always include the authenticated customer ID.
- SQL values use prepared parameters; dynamic sort/filter values are selected from allowlists.
- Passwords are never returned by API responses. Password reset tokens are stored only as hashes.
- In production, serve over HTTPS and set `COOKIE_SECURE=true`.

## Section 7 demo checklist

- [ ] Register a new customer and confirm a `customers` row and cart are created.
- [ ] Confirm the stored password starts with a bcrypt hash, not the submitted password.
- [ ] Sign in, open `/account`, update the profile and address book.
- [ ] Add a product option to the mini-cart and confirm the row is saved in `dbo.cart_items` with its `variant_id`.
- [ ] Change quantity, remove an item, clear the cart, and confirm each change in SQL Server.
- [ ] Use the storefront Log out button and confirm the session cookie is cleared.
- [ ] Try `/account` in a private browser window; it should redirect to sign in.
- [ ] Sign in as Admin and try `/api/admin/dashboard`; then sign in as Customer and confirm the same route returns `403`.
- [ ] Use a simulated reset link, then try using the same link again; the second attempt must fail.
- [ ] Inspect the `.env` file and confirm it is ignored by Git.
- [ ] Complete checkout with a saved address, a delivery method and Cash on Delivery; verify the order, order items, payment record and stock movement in SQL Server.
- [ ] Optionally test Sandbox Demo; confirm it is clearly marked as simulated and no real payment is processed.

See `Backend/README.md` for the folder map and full SQL Server setup. Section 9 deliverables and its one-time migration are documented in `Task9/README_Section9.md`.


### Integrated checkout
The SQL Server edition includes customer checkout, order creation, Cash on Delivery and a sandbox-only simulated payment option. Apply Backend/database/sqlserver/06_order_variant_checkout_support.sql after the cart variant migration before testing order placement.


### Integrated customer checkout

The SQL Server edition includes `/checkout.html` and `/order-confirmation.html`. The cart menu links to **Proceed to checkout**. Checkout requires an authenticated Customer, a saved address from `/account`, an active shipping method and a non-empty cart. The backend computes totals from database prices and fees, verifies variant stock and creates the order transactionally. Run `database/sqlserver/06_order_variant_checkout_support.sql` once after `05_cart_variant_support.sql`; do not rerun the schema or seed scripts on an existing database. See `../../CHECKOUT_SETUP_GUIDE.md`.
