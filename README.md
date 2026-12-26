# PeakFit Sports — Complete Course Project (Sections 1–9)

This package preserves the original Sections 1–8 and adds the Section 9 shopping cart, checkout and order-management completion for the SQL Server edition.

- Start/setup: `START_HERE_SQLSERVER_AR.md`
- Section 9 implementation and migration: `Project/Task9/README_Section9.md`
- Section 9 manual acceptance checklist: `Project/Task9/SECTION9_ACCEPTANCE_CHECKLIST_AR.md`
- Section 9 release notes: `VERSION_NOTES_v1.7_SECTION9.md`
- Admin order management: `ORDERS_MANAGEMENT_GUIDE.md`
- Checkout setup: `CHECKOUT_SETUP_GUIDE.md`
- Security review and deployment guidance: `Project/SECURITY_REVIEW.md`, `Project/DEPLOYMENT_GUIDE_AR.md`

## Existing SQL Server database

Run `Project/Task7/Backend/database/sqlserver/08_section9_commerce_completion.sql` once after the previously applied migrations 05, 06 and 07. Do not rerun the base schema, seed data or migrations 05–07 on an existing database.

The tax rate is configurable through `TAX_RATE` in `.env`; the supplied `0.14` is a coursework example and should be confirmed with the instructor/business.
