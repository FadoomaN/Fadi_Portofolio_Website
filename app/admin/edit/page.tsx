import { redirect } from 'next/navigation';
import { authorizeAdmin } from '@/lib/admin-auth';
import { editorOf } from '@/lib/server/find-editor';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<{ page?: string | string[] }> };

/** Opens the editor of the public page that is named, such as `/edit?page=/projects/amplifier`. */
export default async function EditPage({ searchParams }: Props) {
  const auth = await authorizeAdmin();
  if ('error' in auth) redirect('/login');
  const { page } = await searchParams;
  redirect(await editorOf(auth.supabase, typeof page === 'string' ? page : '/'));
}
