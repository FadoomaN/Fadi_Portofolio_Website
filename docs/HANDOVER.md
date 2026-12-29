# Handover

## Copilot workflow setup

- Branch: `copilot/project-workflow`
- Base: `origin/develop`
- Owner: Copilot
- Platform: repository workflow and shared instructions
- Status: in progress
- Acceptance:
  - Establish canonical AGENTS and Copilot instructions.
  - Record project vision and roadmap.
  - Configure specialist roles where the repository supports them.
  - Avoid active Claude task branches and open PRs.
- Dependencies:
  - PR #8: CSP/security headers.
  - PR #9: database least privilege.
  - PR #10: admin workspace split.
- Decisions:
  - No public visual direction or implementation starts without owner approval.
  - No production migration or infrastructure change is performed.
- Verification:
  - GitHub remote refs fetched.
  - Open PRs and branches inspected.
  - Working branch created from `origin/develop`.
- Tests: documentation-only; `git diff --cached --check` and commit diff review passed.
- Latest verified commit: `4f4f2fd` — Establish shared Copilot project workflow.
- Next action:
  - Push the setup branch.
  - Open a PR to `develop`.
  - Request independent review.
