import { permanentRedirect } from 'next/navigation';
import { projectPath } from '@/lib/project-links';

/** The dev logs had a page of their own. They are now on the project's page. */
export default async function EarlierDevLogPage({ params }: { params: Promise<{ slug: string }> }) {
  permanentRedirect(projectPath(encodeURIComponent((await params).slug)));
}
