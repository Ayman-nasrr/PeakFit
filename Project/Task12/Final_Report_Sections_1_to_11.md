# PeakFit Sports — Final Project Summary (Sections 1–11)

## Project overview

PeakFit Sports is a single-store B2C e-commerce demo for sports and fitness equipment. The project package combines a responsive storefront, Node/Express API, SQL Server database, customer account/order flow, and protected administrator workspace.

## Work across Sections 1–9

- **Section 1:** business idea, scope, business rules, and ERD.
- **Section 2:** relational data model, normalization, schema, sample data, and SQL queries.
- **Section 3:** software requirements, use-case descriptions, and UML material.
- **Section 4:** personas, customer journey, sitemap, wireframes, style guide, and prototype.
- **Section 5:** storefront interface and reusable front-end components.
- **Section 6:** front-end performance work, tests, responsive captures, and Lighthouse baseline/final evidence. The existing D6 report documents five improvements: removing remote Google Fonts, bundling first-party CSS, prioritizing the product image, adding a product skeleton, and reserving header height.
- **Sections 7–8:** SQL Server application APIs and protected customer/admin flows with role-based access.
- **Section 9:** checkout completion, coupons, order history and status, printable invoices, and cancellation workflow.

## Section 10 — Payments and security

Implemented Paymob hosted checkout in sandbox mode alongside COD. A payment starts Pending and changes only after a signed callback passes HMAC and order/amount/currency/integration checks. The project also adds CSRF and origin controls, request limits, rate limiting, secure production cookie settings, parameterized SQL, legal pages, a SQL Server migration, and a two-page OWASP Top 10:2025 review.

## Section 11 — Verification, SEO, and marketing

The backend syntax check passed and the automated Node suite passed 65/65 on 2026-12-14. A 36-case manual acceptance matrix has been prepared but has not been executed. SEO code now includes friendly product URLs, generated sitemap and robots endpoints, canonical product metadata, and Product JSON-LD. A one-month marketing draft, three SVG cards, and KPI definitions are included. The existing Task6 Lighthouse report has before/after comparison data and five documented improvements. The prior Section6 screenshots also expose 12 visual findings that remain open and require retesting against the integrated build.

## Limits before final hand-in

No public deployment, production SQL Server, Paymob test merchant keys, public callback origin, current integrated browser screenshots, completed manual test results, or demo video is evidenced in this workspace. Analytics is not connected. Add those only after the team configures and runs the real demo environment. Complete team names, contribution percentages, and signatures with the actual students.

## Evidence references

- Task6 Lighthouse reports and screenshots: `Project/Task6/evidence/baseline/` and `Project/Task6/evidence/final/`.
- Section10 provider setup and security review: `Project/Task10/`.
- Section11 test matrix, observed bug log, marketing plan, and creative assets: `Project/Task11/`.
- Section12 presentation and handoff checklist: `Project/Task12/`.
