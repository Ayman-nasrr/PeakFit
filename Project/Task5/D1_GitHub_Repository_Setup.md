# D1 — GitHub Repository and Team Contribution Status

## Shared GitHub repository

- Repository: https://github.com/Ayman-nasrr/PeakFit-Sports-Ecommerce
- Visibility: Public
- Default branch: `main`
- The repository is created and contains the current Section 5 source code, README, `.gitignore`, `.gitattributes`, contribution instructions, and the D4 capture workflow.

## What Section 5 D1 asks for

The Section 5 brief asks for a GitHub repository with a README, a clear folder structure, a `.gitignore`, and visible commits from each team member. It does not specifically require re-uploading all earlier section deliverables to GitHub. Sections 1–4 are retained in this complete project ZIP.

## Current contribution status

The current GitHub commit history contains commits from the repository owner `Ayman-nasrr`. The other five team members still need to contribute using their own GitHub accounts. Do not create commits under another student's identity or fabricate history.

## Team workflow

1. Open the shared repository link above.
2. Each member signs in to GitHub using their own account.
3. Clone the repository and create a task branch:

```bash
git clone https://github.com/Ayman-nasrr/PeakFit-Sports-Ecommerce.git
cd PeakFit-Sports-Ecommerce
git switch -c feat/your-contribution
```

4. Configure the member's own verified Git identity if needed:

```bash
git config user.name "Your Full Name"
git config user.email "your-verified-github-email@example.com"
```

5. Make and test a real change, then commit and push it:

```bash
git add .
git commit -m "feat(frontend): describe your actual contribution"
git push -u origin feat/your-contribution
```

6. Open a Pull Request to `main` or merge according to the team's agreed process.

## D1 checklist

- [x] Public GitHub repository created.
- [x] README present.
- [x] `.gitignore` present.
- [x] Clear Section 5 source folder structure present.
- [x] Contribution instructions present.
- [ ] Commits from all six team members — five members still need to contribute from their own accounts.


## Update for the complete v1.7 package

This D1 section records the repository state at the original Section 5 checkpoint. The complete v1.7 package now includes the full project structure under `Project/Task1/` through `Project/Task9/` (and supplemental material where included). After the full-package update is pushed to `main`, this same repository is intended to serve as the shared repository for the integrated project. Invite all other team members through GitHub repository settings; each member must accept the invitation and make genuine commits from their own account.
