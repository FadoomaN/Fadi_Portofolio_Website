# Decisions

Newest first. Add an entry when a choice would surprise the next person, and say what it replaced.

| Decision | Reason |
| --- | --- |
| Journey stories keep two tables, `thread_subthreads` and `thread_entries`. The admin sees one item. | One table was planned. Comments and reactions belong to the entry, and the site that is live now reads both tables, so a merge would break it between the migration and the deploy. |
| Uploaded images are read with `sharp` on the server. | It is the only reliable way to check the content, remove the location from photos and learn the size. |
| Images are named by their address, not by a media ID. | Existing and external images work without being registered. |
| A draft lives only in `content_items`. The live tables hold only what was published. | A mistake in a public query cannot show a draft. |
| Saves carry the version they started from. | Two open tabs cannot overwrite each other without notice. |
| Unknown content is refused with a message, never removed. | Text must not disappear without the owner knowing. |
| An article is one document, not a row for each block. | A save then succeeds or fails as a whole. |
| Host routing is in `next.config.ts`. `proxy.ts` only renews admin sessions and sets the security policy. | Rewriting in `proxy.ts` failed behind the HTTPS proxy. `tests/e2e/hosts.spec.ts` repeats that setup. |
| Standard Next.js replaced vinext. | vinext was an early beta. The application code needed few changes. |
| One application serves both hosts. | Visitors do not download admin code, and there is no second service to run. |
| Supabase, its sign-in and the authenticator stay. | The core is sound. |
| The old migrations were corrected in place, with the same version numbers. | They could not build a database from empty, and production's history still has to match. |
