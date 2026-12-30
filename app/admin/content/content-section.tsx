'use client';

import type { Thread } from '@/lib/content';
import './content.css';
import BlockSection from '../blocks/block-section';
import ContentCalendar from './content-calendar';
import ContentList, { type ListView } from './content-list';
import ContentLoader from './content-loader';
import { isKind } from './content-kinds';
import QuickPost from './quick-post';
import TemplateList from './template-list';

/** Shows what the address names: `/content`, `/content/<kind>`, `/content/trash`, `/content/quick`, `/content/calendar`, `/content/templates`, `/content/blocks` or `/content/<kind>/<id>`. */
export default function ContentSection({ path, threads }: { path: string[]; threads: Thread[] }) {
  const [view, id] = path;
  if (isKind(view) && id) return <ContentLoader key={`${view}-${id}`} kind={view} id={id} threads={threads} />;
  if (view === 'quick') return <QuickPost />;
  if (view === 'blocks') return <BlockSection id={id} />;
  if (view === 'templates') return <TemplateList />;
  if (view === 'calendar') return <ContentCalendar />;
  const known: ListView = isKind(view) || view === 'trash' ? view : 'all';
  return <ContentList view={known} />;
}
