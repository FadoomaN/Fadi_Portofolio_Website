import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { authorizeAdmin, sameOrigin } from '@/lib/admin-auth';
import { readJsonObject } from '@/lib/http';
import { InputError, isUuid, readProjectInput } from '@/lib/server/project-input';

const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });

const SAVE_ERRORS: Record<string, [message: string, status: number]> = {
  '22023': ['Publishing requires description, version, domain, started date and stack.', 400],
  '23505': ['That project address is already in use.', 409],
  P0002: ['Project no longer exists. Refresh the list.', 404],
};

export async function GET(request: NextRequest) {
  const auth = await authorizeAdmin();
  if ('error' in auth) return json({ error: auth.error }, auth.status);
  const id = new URL(request.url).searchParams.get('id');
  if (!isUuid(id)) return json({ error: 'Choose a valid project.' }, 400);
  const { data, error } = await auth.supabase.from('project_blocks')
    .select('id,type,sort_order,data').eq('project_id', id).order('sort_order').order('created_at');
  if (error) return json({ error: 'Project blocks could not be loaded.' }, 500);
  return json({ blocks: data ?? [] });
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: 'Invalid request origin.' }, 403);
  const auth = await authorizeAdmin();
  if ('error' in auth) return json({ error: auth.error }, auth.status);
  let input;
  try {
    input = readProjectInput(await readJsonObject(request));
  } catch (reason) {
    return json({ error: reason instanceof InputError ? reason.message : 'Invalid project data.' }, 400);
  }

  const { data: project, error } = await auth.supabase.rpc('save_project', {
    p_id: input.id, p_fields: input.fields, p_blocks: input.blocks,
  });
  if (error || !project) {
    const [message, status] = SAVE_ERRORS[error?.code ?? '']
      ?? ['The project could not be saved. Nothing was changed.', 503];
    return json({ error: message }, status);
  }
  revalidatePath('/');
  revalidatePath('/projects', 'layout');
  revalidatePath('/admin');
  return json({ ok: true, project });
}

export async function DELETE(request:NextRequest){
  if (!sameOrigin(request)) return json({ error: 'Invalid request origin.' }, 403);
  const auth = await authorizeAdmin();
  if ('error' in auth) return json({ error: auth.error }, auth.status);
  let body: Record<string, unknown>;
  try { body = await readJsonObject(request); }
  catch { return json({ error: 'Invalid delete request.' }, 400); }
  const { id } = body;
  const confirmTitle = typeof body.confirmTitle === 'string' ? body.confirmTitle : '';
  if (!isUuid(id) || !confirmTitle || confirmTitle.length > 160) {
    return json({ error: 'Choose a saved project and enter its exact title.' }, 400);
  }
  const { data: project, error: readError } = await auth.supabase.from('threads')
    .select('title,slug').eq('id', id).eq('destination', 'projects').maybeSingle();
  if (readError) return json({ error: 'Project could not be checked. Try again.' }, 503);
  if (!project) return json({ error: 'Project no longer exists. Refresh the list.' }, 404);
  if (project.title !== confirmTitle) return json({ error: 'The project title changed. Refresh before deleting.' }, 409);

  // One database delete atomically cascades to blocks, dev logs and their blocks,
  // legacy thread entries/media/feedback, subthreads and activity records.
  // Storage files can be shared by other content, so their objects are retained.
  const { data: deleted, error } = await auth.supabase.from('threads').delete()
    .eq('id', id).eq('destination', 'projects').eq('title', confirmTitle).select('id').maybeSingle();
  if (error) return json({ error: 'Project could not be deleted. Nothing was removed.' }, 503);
  if (!deleted) return json({ error: 'The project changed before deletion. Refresh and try again.' }, 409);
  revalidatePath('/');
  revalidatePath('/projects');
  revalidatePath(`/projects/${project.slug}`, 'layout');
  revalidatePath('/admin');
  return json({ ok: true, id: deleted.id });
}
