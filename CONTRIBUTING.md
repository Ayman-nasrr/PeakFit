# Contributing to PeakFit Sports

PeakFit Sports is the complete E-Commerce course project. It includes business analysis, database design, requirements/UML, UI/UX, the storefront, a Node.js/Express backend, SQL Server integration, administration, cart, checkout and order management.

## Team workflow
1. Pull the latest `main` branch.
2. Create a focused branch for the task: `git switch -c feat/short-description`.
3. Make a real, reviewable contribution and test the affected area.
4. Commit from your own GitHub account and verified email.
5. Push your branch and open a Pull Request to `main`.
6. Review the changes before merging.

## Commit identity
Each member must use their own GitHub account and verified email. Never share passwords or tokens, commit under another student's identity, or create artificial commits. Contribution history is part of the course evidence.

## Project conventions
- Preserve the accepted Section 4 design direction and existing design tokens.
- Keep frontend files in `Project/Task5/PeakFit_Frontend/`.
- Keep backend source in `Project/Task7/Backend/`.
- Keep database schema, seed data and migrations in the existing SQL Server database folder.
- Never commit `.env`, database credentials, API secrets, uploaded personal data or production secrets.
- Do not use real customer/payment data. The Sandbox Demo payment option is simulated coursework functionality.

## Before opening a pull request
Run the checks relevant to your change. For backend changes:

```bash
cd Project/Task7/Backend
npm run check
npm test
```

For environment setup, database migrations and deployment, follow `Project/README.md` and `Project/DEPLOYMENT_GUIDE_AR.md`.
