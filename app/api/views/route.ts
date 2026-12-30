import { NextResponse, type NextRequest } from 'next/server';
import { countView } from '@/lib/server/page-views';
import { failedForm, readPublicForm } from '@/lib/server/public-form';

export async function POST(request: NextRequest) {
  try {
    const { path } = await readPublicForm(request);
    await countView(request, path);
    return new NextResponse(null, { status: 204 });
  } catch (reason) {
    return failedForm(reason, 'The view was not counted.');
  }
}
