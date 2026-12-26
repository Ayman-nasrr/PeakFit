# PeakFit Sports — Sections 10–12 Work Plan

This tracker distinguishes implementation, existing evidence, and external setup still required. A status is complete only when the artifact or runtime evidence exists.

## Section 10 — Payment & Security

**Implemented**
- Paymob hosted checkout in test mode and COD, with environment-only test credentials.
- Pending records and HMAC-SHA512 callback verification; callback type, amount, currency, integration, provider order reference, and idempotency checks.
- CSRF and origin checks, rate limits, request-size bounds, Helmet/CSP, production cookie settings, and parameterized SQL.
- Privacy, Terms, and Returns pages linked from the storefront.
- SQL Server migration 09 and two-page OWASP Top 10:2025 review PDF.

**Pending evidence**
- Apply migration on target SQL Server; use Paymob sandbox credentials and public HTTPS callback to capture success, failure, refund, duplicate, and invalid-HMAC results.
- Capture current integrated customer/admin/payment screenshots. The existing Section 6 visual captures predate backend integration and include open UI findings.

## Section 11 — Testing, Deployment, SEO & Marketing

**Implemented / available**
- Backend automated suite: 65 passed, 0 failed; syntax check passed on 2026-12-14.
- 36 manual acceptance cases prepared. Actual results remain Not run until executed.
- Existing Task6 Lighthouse baseline and final reports include matched runs and five documented performance improvements.
- Added friendly product routes, dynamic sitemap and robots endpoints, product-specific canonical metadata and Product JSON-LD.
- One-month marketing plan, three SVG creative samples, and KPI definitions prepared.
- Logged 12 open visual findings from existing Section6 captures; they need retest against the current integrated build.

**Pending**
- Execute manual/browser/responsive and payment acceptance tests, record actual defects and retests, then update the bug log.
- Validate SEO endpoints and structured data against the public site.
- Deploy the app with a reachable database, then record a public URL and deployment evidence.
- Configure analytics with an actual property only after the team supplies the ID and approves privacy wording.

## Section 12 — Final Delivery

**Prepared**
- Validated 11-slide editable PowerPoint, Section 10 security PDF, project summary, source/install notes, contribution table template, and user manual draft.

**Pending**
- Final report PDF covering Sections 1–11, current customer/admin screenshots, completed manual, 3–5 minute demo video, signed real team contribution table, and live demo details.

## External dependencies

The workspace does not contain Paymob sandbox credentials, a public HTTPS callback origin, the target SQL Server, or a hosting/database account. Team member names and signatures also require the actual team. Do not substitute mock payment evidence, invented bugs, signatures, screenshots, measurements, or public URLs.
