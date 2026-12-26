# Acceptance test record — Section 11

**Status:** Test cases prepared; manual execution not recorded. Use only the `Actual result`, `Status`, and `Evidence` columns after a real run. Environment and date should be entered per test session. All payment scenarios need the configured Paymob sandbox and public HTTPS callback.

| ID | Area | Case | Expected result | Actual result | Status | Evidence |
|---|---|---|---|---|---|---|
| TC01 | Functional | Register with valid customer details | Account created and user is signed in | Not run | Not run | — |
| TC02 | Validation | Register with malformed email | Validation error; no account created | Not run | Not run | — |
| TC03 | Validation | Register with weak password | Password policy error | Not run | Not run | — |
| TC04 | Security | Sign in with valid customer credentials | Customer session established | Not run | Not run | — |
| TC05 | Security | Submit repeated invalid sign-ins | Rate limit response after configured threshold | Not run | Not run | — |
| TC06 | Functional | Sign out and revisit account | Session cleared and protected page redirects | Not run | Not run | — |
| TC07 | Functional | Request password reset for existing email | Non-enumerating confirmation shown | Not run | Not run | — |
| TC08 | Functional | Browse and search catalog | Matching products shown | Not run | Not run | — |
| TC09 | Functional | Filter catalog by category | Only matching products shown | Not run | Not run | — |
| TC10 | Functional | Open product detail from friendly URL | Correct product, title, canonical URL and Product schema shown | Not run | Not run | — |
| TC11 | Validation | Open unknown product ID | Not-found/error state shown without crash | Not run | Not run | — |
| TC12 | Functional | Add valid product and quantity to cart | Correct item and total shown | Not run | Not run | — |
| TC13 | Validation | Set cart quantity above stock | Quantity rejected and total unchanged | Not run | Not run | — |
| TC14 | Functional | Apply valid coupon | Discount matches server-calculated rule | Not run | Not run | — |
| TC15 | Validation | Apply expired/invalid coupon | Clear rejection; no discount applied | Not run | Not run | — |
| TC16 | Functional | Checkout with COD and valid address | Order created with COD payment record | Not run | Not run | — |
| TC17 | Functional | Attempt checkout with empty cart | Request rejected; no order created | Not run | Not run | — |
| TC18 | Security | Submit mutation without CSRF token | API returns 403; no state changed | Not run | Not run | — |
| TC19 | Security | Submit cross-site mutation with foreign Origin | API returns 403 | Not run | Not run | — |
| TC20 | Security | Submit SQL injection-shaped catalog input | Treated as data; no unauthorized query effect | Not run | Not run | — |
| TC21 | Security | Submit markup in review/text input | Stored/rendered as text; script does not execute | Not run | Not run | — |
| TC22 | Security | Access admin API as customer | Access denied | Not run | Not run | — |
| TC23 | Security | Access customer order as another customer | Access denied/no data leakage | Not run | Not run | — |
| TC24 | Functional | Admin updates product stock/price | Authorized change saved and visible | Not run | Not run | — |
| TC25 | Functional | Admin processes eligible cancellation | Status and stock follow cancellation rules | Not run | Not run | — |
| TC26 | Payment | Start Paymob test checkout | Pending record created and hosted test page opens | Not run | Not run | — |
| TC27 | Payment | Complete successful Paymob sandbox payment | Signed callback changes matching payment to Paid | Not run | Not run | — |
| TC28 | Payment/Security | Send callback with invalid HMAC | Callback rejected; payment unchanged | Not run | Not run | — |
| TC29 | Payment/Security | Send valid-HMAC callback with wrong amount | Callback rejected; payment unchanged | Not run | Not run | — |
| TC30 | Payment | Replay same signed provider callback | Accepted idempotently; no duplicate state transition | Not run | Not run | — |
| TC31 | Payment | Complete failed Paymob sandbox transaction | Verified callback marks payment Failed | Not run | Not run | — |
| TC32 | Payment | Admin full-refunds paid test order in provider | Payment becomes Refunded only after verified callback | Not run | Not run | — |
| TC33 | SEO | Fetch `/robots.txt` and `/sitemap.xml` | Valid text/XML and intended public URLs | Not run | Not run | — |
| TC34 | Responsive | Browse storefront at 360px mobile width | No horizontal overflow; key actions usable | Not run | Not run | — |
| TC35 | Responsive | Browse checkout at tablet width | Form and order summary remain usable | Not run | Not run | — |
| TC36 | Browser | Complete catalog/cart flow in Chrome, Edge, Firefox | No blocking console/runtime errors | Not run | Not run | — |

## Bug log

No verified Section 11 defect count is claimed yet. Record issues discovered while running the matrix in a separate dated log with reproduction steps, severity, owner, fix, and retest evidence.
