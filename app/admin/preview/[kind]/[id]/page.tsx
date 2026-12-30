import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { fontVariables } from '@/app/fonts';
import { authorizeAdmin } from '@/lib/admin-auth';
import { RouteError, type AdminDatabase } from '@/lib/server/admin-route';
import { loadItem, loadRevision, readTarget } from '@/lib/server/content-items';
import { fillSharedBlocks } from '@/lib/shared-blocks';
import DraftPage from './draft-page';
import '../../../content/content.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Preview', robots: { index: false } };

type Props = { params: Promise<{ kind: string; id: string }>; searchParams: Promise<{ version?: string }> };

async function load(db: AdminDatabase, params: { kind: string; id: string }, revisionId?: string) {
  try {
    const { kind, id } = readTarget(params);
    if (revisionId) return { kind, snapshot: (await loadRevision(db, id, revisionId)).snapshot };
    const { draft, live } = await loadItem(db, kind, id);
    return { kind, snapshot: (draft ?? live)! };
  } catch (reason) {
    if (reason instanceof RouteError && reason.status === 404) notFound();
    throw reason;
  }
}

/** Shows the saved draft, or one earlier version, with the parts of the public page. */
export default async function PreviewPage({ params, searchParams }: Props) {
  const auth = await authorizeAdmin();
  if ('error' in auth) redirect('/login');
  const { version } = await searchParams;
  const { kind, snapshot: saved } = await load(auth.supabase, await params, version);
  const [{ document: body }] = await fillSharedBlocks(auth.supabase, [{ document: saved.body }]);
  const snapshot = { ...saved, body };
  return (
    <>
      <p className="content-preview-note">
        Preview of {version ? 'an earlier version' : 'the newest saved draft'}. Only you can see this page.
      </p>
      <main className={`site ${fontVariables}`}>
        <DraftPage db={auth.supabase} kind={kind} snapshot={snapshot} />
      </main>
    </>
  );
}
