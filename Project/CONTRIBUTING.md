# Contributing to PeakFit Sports

The shared repository must show the real work of every approved team member. Each person should use their own GitHub account and verified email for commits. Do not commit under another student's identity and do not create commits just to make the history look active.

## Team roster

Complete this table in the shared repository before the first team push.

| Team member | GitHub username | Main area / contribution |
|---|---|---|
| Member 1 / Team Leader | To be filled by the team | Coordination and integration |
| Member 2 | To be filled by the team | To be assigned |
| Member 3 | To be filled by the team | To be assigned |
| Member 4 | To be filled by the team | To be assigned |
| Member 5 | To be filled by the team | To be assigned |
| Member 6 | To be filled by the team | To be assigned |

## Branch workflow

1. Pull the latest `main` branch before starting work.
2. Create a focused branch, for example `feat/section5-home-page` or `fix/mobile-navigation`.
3. Make a small, understandable change and test the affected page.
4. Commit from your own GitHub identity with a descriptive message.
5. Push your branch and open a pull request, or follow the team's agreed review process.
6. Merge only after reviewing the diff and checking that the project still runs.

## Commit message examples

- `chore: initialize shared project repository`
- `feat(frontend): build responsive home page`
- `feat(frontend): add product listing layout`
- `refactor(components): reuse shared product card`
- `fix(responsive): prevent mobile navigation overflow`
- `docs(section5): add responsive evidence`

## Git identity

Check your own identity before committing:

```bash
git config user.name
git config user.email
```

Set it locally only if needed, using your own name and GitHub-verified email:

```bash
git config user.name "Your Full Name"
git config user.email "your-verified-email@example.com"
```

Each member should make commits for work they actually completed. The repository history is part of the course assessment evidence.
