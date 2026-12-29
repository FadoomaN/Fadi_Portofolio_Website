<h1 align="center">🌐 Fadi Al Hazim — My Corner of the Internet</h1>

<p align="center"><strong>More than a portfolio. A place to build, share, learn and document my journey.</strong></p>

<p align="center">
  <a href="https://fadialhazim.com"><img alt="Visit the live website" src="https://img.shields.io/badge/Visit-fadialhazim.com-2563EB?style=for-the-badge&logo=googlechrome&logoColor=white"></a>
  <img alt="React" src="https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-181818?style=for-the-badge&logo=supabase&logoColor=3FCF8E">
  <img alt="Live project" src="https://img.shields.io/badge/Status-Live_and_Evolving-238636?style=for-the-badge">
</p>

---

## 👋 Why I built this

I wanted a place on the internet that actually feels like me.

A traditional portfolio tells you what someone has already done. I wanted something that also shows what I am doing right now, what I am learning, what I am excited about and how my ideas develop over time.

So I started building my own personal publishing platform — a mixture of an engineering portfolio, a development journal and my own little social space on the internet.

I am a computer engineer with a particular love for embedded systems, but I enjoy exploring technology far beyond that field. Building this website has given me a chance to learn about full-stack development, databases, authentication, deployment and the many details that make a real web application work.

I have also used AI-assisted development along the way. For me, it is another opportunity to explore ideas, learn new tools and understand how the pieces of a larger system fit together.

## ✨ Explore the website

| Section | What it is about |
| --- | --- |
| 👨‍💻 Projects | Engineering projects, technical explanations and code examples |
| 📝 Dev Logs | The process behind the projects, including ongoing development |
| 🌱 Journey | Personal updates, experiences and things I am learning |
| 💬 Community | Likes, comments and interaction with published content |
| 📰 News & career | Updates about my professional journey |
| 🔧 Admin workspace | Private tools for managing and publishing content |

**[Explore the live website →](https://fadialhazim.com)**

## 🧩 How it fits together

```mermaid
flowchart TD
    V["Public visitors"] --> A["Public website"]
    O["Site owner"] --> B["Private admin workspace"]
    A --> C["Next.js application"]
    B --> C
    C --> D["Supabase Auth"]
    C --> E["PostgreSQL and RLS"]
    C --> F["Media storage"]
```

The public website and private admin workspace run from the same application, with separate hostnames and access controls.

## 💡 A project that grows with me

This is not a one-time portfolio assignment. It is an evolving personal project that I can keep improving as I grow as an engineer. I want visitors to see the person behind the code, including the experiments and the learning process.

---

## 🛠️ Technical documentation

The following sections cover the existing application architecture, setup and deployment.

## Stack

- Next.js 16 and React 19
- TypeScript
- Supabase Auth, PostgreSQL, Row Level Security, and media storage
- TipTap for project rich text
- Prism for public and Admin code highlighting

## Local development

Use Node.js 22.13 or newer.

```sh
npm install
npm run dev
```

```sh
npm run typecheck
npm run lint
npm run format    # lays out the code; CI runs format:check
npm test          # unit tests
npm run check     # behavior checks with a mocked Supabase
npm run test:db   # database tests, see docs/testing.md
npm run test:e2e  # browser tests, see docs/testing.md
npm run build
```

Every pull request runs all of these.

## Structure

- `app/` — public routes, Admin workspace, auth screens, and API routes
- `app/admin/` — Admin shell and feature editors
- `app/journey/` — public Journey pages and interaction components
- `app/projects/` — public project, block, code, and Dev Log rendering
- `lib/` — shared content, auth, project, Prism, HTTP, and Supabase utilities
- `supabase/migrations/` — reproducible database changes
- `scripts/` — focused behavior checks and the test database builder
- `tests/` — unit, database and browser tests

Route-specific components stay beside their routes. Shared project data definitions and validation live in `lib/projects.ts`; editor and public renderer code remain separate.

## Host architecture

The same application serves two hostnames:

- `fadialhazim.com` — public portfolio
- `admin.fadialhazim.com` — private Admin and auth UI

Admin sections use root-level paths on the Admin hostname, such as `/profile` and `/threads/projects`. `next.config.ts` maps them to the pages under `app/admin/` and sends `/admin` on the public hostname to the Admin hostname. `proxy.ts` renews an expired admin session. That is routing only: every admin page and API checks access itself.

For local development, open `http://localhost:3000` for the public site and `http://admin.localhost:3000` for the Admin.

Behind a reverse proxy, `request.url` holds the server's own address. Use the helpers in `lib/hosts.ts` for the address a visitor used, and relative redirects in API routes.

Admin access requires an authenticated Supabase user, membership in `admin_users`, and an AAL2 MFA session. Mutating Admin APIs also enforce same-origin requests.

## Environment variables

Copy `.env.example` to `.env.local` and fill it in. [docs/deployment.md](docs/deployment.md#environment) explains each value. Never commit `.env.local`.

## Deployment

The release steps, pending migrations and rollback are in [docs/deployment.md](docs/deployment.md). Database rules are in [docs/database.md](docs/database.md).

See [VPS Supabase keep-alive setup](docs/supabase-keepalive.md) for secret generation,
the server environment, the helper command, and the Monday/Wednesday/Saturday cron.

---

<p align="center"><a href="https://github.com/FadoomaN">Fadi Al Hazim</a> · <a href="https://fadialhazim.com">Follow my journey</a><br><em>Stay curious. Keep building. Never stop learning. 🚀</em></p>
