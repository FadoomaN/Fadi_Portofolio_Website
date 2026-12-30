import { loadSearchEntries } from '@/lib/search-entries';

/** What the quick search looks through. The browser asks for it once, when the search is opened. */
export async function GET() {
  try {
    const entries = await loadSearchEntries();
    return Response.json({ entries }, { headers: { 'Cache-Control': 'private, max-age=60' } });
  } catch {
    return Response.json({ error: 'Search is unavailable right now.' }, { status: 503 });
  }
}
