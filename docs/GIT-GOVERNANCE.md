# Git governance
Suggested branches: `main` (protected), `develop`, `feature/assessment-NN-*`, `hotfix/*`.
Require pull requests, one reviewer, passing CI, no direct pushes to `main`, and reviewed DB migrations.
Use semantic commits. Tag verified milestones as `fincore-assessment-NN`.
Hotfix: branch from main, reproduce with a failing regression test, patch minimally, run full CI, review, merge, tag and backport if needed.
Repository branch protection must be enabled in GitHub settings; a local commit cannot enable hosted protections.
