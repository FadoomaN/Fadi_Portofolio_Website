# Roadmap

This roadmap is derived from the project onboarding scope and existing repository work.
Owner-approved public visual direction is a gate; technical and security work may proceed independently.

## Foundation

- Complete Next.js migration and deployment documentation.
- Preserve admin authentication, MFA, RLS, same-origin validation, and least-privilege access.
- Keep database migrations reproducible and testable.
- Maintain CI and browser coverage for publish workflows.

## Active shared work

- Security response headers and CSP.
- Least-privilege database roles and media storage rules.
- Split and unify the admin workspace request patterns.

## Public platform

- Establish approved art direction after professional reference research.
- Refine navigation and content discovery.
- Improve projects, development logs, journey threads/subthreads, news, about, and experience.
- Add only approved motion and interaction after public direction approval.

## CMS and administration

- Complete create/edit/preview/save/reload/publish workflows.
- Improve rich text, code editing, media, publishing, inbox, and status feedback.
- Extend testing for all CMS workflows and failure recovery.

## Operations

- Keep VPS deployment manual until owner approval.
- Preserve Cloudflare DNS/Turnstile where used and prepare legacy Workers hosting for disconnection.
- Document migrations, rollback, and verified production fingerprints.
