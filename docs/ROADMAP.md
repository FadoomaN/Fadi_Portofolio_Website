# Roadmap

One roadmap for everyone who works here. [PROGRESS.md](PROGRESS.md) says who does what now, and [DECISIONS.md](DECISIONS.md) says why.

The owner deploys once, when the whole project is finished, reviewed and tested. Until then a phase ends as a tested state of `develop`. Production deploys, production migrations, server changes and changes to how the owner signs in each need the owner's approval.

## 1. Stop content loss: done

Editors keep unsaved text, a save succeeds or fails as a whole, and every pull request is checked automatically.

## 2. Foundation: built

Done: Next.js, separate public and admin hosts, migrations that build the database from empty, security headers, sign-in and password recovery, and a deployment guide.

Open: a full test on a separate environment before the owner deploys.

*Done when* sign-in, authenticator and recovery work with a test account on a separate environment.

## 3. Content model: in progress

- Drafts, history, trash and address redirects for projects, dev logs, news and journey stories.
- A media library that knows where each image is used.
- Homepage settings and a public project stage.
- Shared colours, type, spacing and basic components. The public part waits for the approved direction.

*Done when* addresses, IDs and media are unchanged and row counts match before and after the migrations.

## 4. Admin platform: in progress

- One editor for journey stories, projects, dev logs and news, with autosave, preview, history, restore and conflict handling.
- A start page that continues a draft and shows what needs attention. Every number is real.
- Media with focal points and accurate crops.
- Comment review, message archive, homepage control and a security page with real sessions.

*Done when* create, edit, preview, save, reload, publish and public display pass on desktop and phone, and tests with a lost connection, an ended session and two open tabs lose no text.

## 5. Public website: waits for the owner

The steps are website references, art direction, static designs, the owner's approval, a prototype, the owner's approval, and then implementation. No redesign enters the application before that.

Planned: a homepage with the active project and latest updates, `/news`, search, a feed, a sitemap, previous and next links, and new pages for every section.

*Done when* pages work from 320 to 2560 px by mouse, touch and keyboard in both themes, and old addresses still work.

## 6. Performance and final review

Cached public pages that clear on publish, images in the right size, manual accessibility checks, real phones, Safari and Firefox. Old tables, styles and packages go after one stable release and a backup.

## Later, if they earn their place

Scheduled publishing, content export, a project started from a GitHub repository, working demos inside dev logs, "new since your last visit".

Not planned: visitor analytics, several user roles, real-time collaboration, AI writing, a free-form page builder, paid video streaming.
