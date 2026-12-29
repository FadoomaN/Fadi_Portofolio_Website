# Copilot Repository Instructions

Follow [AGENTS.md](../AGENTS.md) as the canonical repository workflow.

Before implementation:

- Fetch and inspect remote refs, status, branches, commits, pull requests, and task ownership.
- Read `docs/PROJECT_VISION.md`, `docs/ROADMAP.md`, `docs/PROGRESS.md`, and `docs/HANDOVER.md`.
- Use a dedicated task branch from `origin/develop`.
- Avoid active Claude branches and open pull requests unless explicitly taking ownership.
- Preserve existing local changes and unrelated work.

Keep code surgical and consistent with nearby patterns. Prefer existing helpers and tests.
Use route-local components for route-specific behavior and shared modules for reused domain logic.
Run relevant verification, report unavailable checks explicitly, and complete a final diff review.
Update your row in `docs/PROGRESS.md`: task, owner, branch, state and next step. Put decisions and test results in the pull request.

Public visual direction requires owner approval. Do not integrate the rejected concepts or invent personal information.
Never merge to `master`, apply production migrations, or change production infrastructure without explicit approval.
