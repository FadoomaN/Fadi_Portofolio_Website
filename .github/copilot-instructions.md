# Copilot Repository Instructions

Follow [AGENTS.md](../AGENTS.md) as the canonical repository workflow.

Before implementation:

- Fetch and inspect remote refs, status, branches, commits, pull requests, and task ownership.
- Read `docs/PROJECT_VISION.md`, `docs/ROADMAP.md`, `docs/PROGRESS.md`, and `docs/HANDOVER.md`.
- Use a dedicated task branch from `origin/master`.
- Avoid active Claude branches and open pull requests unless explicitly taking ownership.
- Preserve existing local changes and unrelated work.

Keep code surgical and consistent with nearby patterns. Prefer existing helpers and tests.
Use route-local components for route-specific behavior and shared modules for reused domain logic.
Run relevant verification, report unavailable checks explicitly, and complete a final diff review.
List a task in `docs/PROGRESS.md` only until it has a pull request: task, owner, branch and state. Do not list what is merged. Put decisions and test results in the pull request.

Public visual direction requires owner approval. Do not integrate the rejected concepts or invent personal information.
Never push to `master` directly or merge into it without the owner's explicit approval, and never apply production migrations or change production infrastructure without explicit approval.
