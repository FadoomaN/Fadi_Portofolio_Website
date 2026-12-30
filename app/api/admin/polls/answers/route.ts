import { adminRoute } from '@/lib/server/admin-route';
import { readIds } from '@/lib/server/form-fields';
import { deleteAnswers, listAnswers, setAnswerState } from '@/lib/server/poll-answers';

export const GET = adminRoute(({ db, request }) => {
  const { searchParams } = request.nextUrl;
  return listAnswers(db, {
    poll: searchParams.get('poll'),
    state: searchParams.get('state'),
    before: searchParams.get('before'),
  });
});

/** Shows or hides written answers. */
export const PATCH = adminRoute(async ({ db, readBody }) => {
  const body = await readBody();
  return { answers: await setAnswerState(db, readIds(body, 'answers'), body.state) };
});

export const DELETE = adminRoute(async ({ db, readBody }) => {
  await deleteAnswers(db, readIds(await readBody(), 'answers'));
  return { ok: true };
});
