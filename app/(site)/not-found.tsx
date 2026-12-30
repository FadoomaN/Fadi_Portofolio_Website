import type { Metadata } from 'next';
import PageNotFound from '@/app/components/page-not-found';

export const metadata: Metadata = { title: 'Page not found — Fadi Al Hazim' };

/** For a page that asked for something that does not exist. The layout around it has the header and footer already. */
export default function NotFound() {
  return <PageNotFound />;
}
