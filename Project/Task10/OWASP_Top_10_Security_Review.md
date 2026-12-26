# OWASP Top 10 Security Review — PeakFit Sports Demo

**Review scope:** repository implementation review of the PeakFit Sports storefront and Node/SQL Server API. **Date:** 2026-12-14. **Type:** static code review plus automated test results; this is not a penetration test or production certification.

## Controls observed

- Database operations use parameterized statements in the backend; the API has request body limits and a general rate limiter, with tighter limits on authentication routes.
- Helmet security headers and a restrictive Content Security Policy are configured. Mutating API requests check origin and a CSRF token. Production cookies are configured with secure and SameSite settings.
- Paymob credentials are read from environment variables and test mode rejects live key prefixes. Payment state changes are based on HMAC-verified provider callbacks; amount, currency, configured integration, and provider order reference are checked. A provider-event ledger handles duplicate callbacks.
- The storefront does not collect card details; hosted checkout is used. Privacy, Terms, and Returns pages are available.
- Automated verification on 2026-12-14: syntax check passed and 65 automated tests passed.

## OWASP Top 10 (2025) mapping

1. **Broken Access Control:** customer/admin route authorization is enforced in API middleware. Verify role boundaries with the manual test matrix.
2. **Security Misconfiguration:** Helmet/CSP, disabled `x-powered-by`, body limits, production cookie settings, and environment validation reduce exposure. Production deployment configuration is not yet verified.
3. **Software Supply Chain Failures:** dependencies are declared and lockfiles are present. No independent dependency audit is claimed in this review.
4. **Cryptographic Failures:** payment callback HMAC is SHA-512 and compared in constant time; credentials are environment-only. Verify transport termination uses HTTPS in deployment.
5. **Injection:** parameterized SQL statements are used; input validation is present. Manual negative testing remains required.
6. **Insecure Design:** payment starts Pending and the browser redirect cannot mark it Paid; cancellation/refund workflow requires provider confirmation for online payments.
7. **Authentication Failures:** login/reset routes have rate limits and session cookies are configured securely for production. Verify lockout/session behavior in acceptance tests.
8. **Software or Data Integrity Failures:** signed callbacks and idempotency checks protect payment updates. Review package integrity and deployment pipeline before release.
9. **Security Logging and Alerting Failures:** payment callback events are recorded in a database ledger. Centralized alerting and operational log review are not configured in this demo.
10. **Mishandling of Exceptional Conditions:** API errors are handled and request sizes are bounded; perform runtime checks for provider/API outages and database failures.

## Evidence and limitations

Evidence available in the workspace: source configuration and automated test output. No live Paymob keys, public HTTPS callback URL, production SQL Server, browser screenshots, or independent security scan were available during this review. Therefore provider callback outcomes, deployment controls, and manual browser results remain unverified. Attach screenshots of the actual browser and database state after running the acceptance matrix; redact all credentials and personal data.

Reference: [OWASP Top 10:2025](https://owasp.org/Top10/2025/).
