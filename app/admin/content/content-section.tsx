'use client';

import './content.css';
import ContentList, { type ListView } from './content-list';
import ContentLoader from './content-loader';
import { isKind } from './content-kinds';

/** Shows what the address names: `/content`, `/content/<kind>`, `/content/trash` or `/content/<kind>/<id>`. */
export default function ContentSection({ path }: { path: string[] }) {
  const [view, id] = path;
  if (isKind(view) && id) return <ContentLoader key={`${view}-${id}`} kind={view} id={id} />;
  const known: ListView = isKind(view) || view === 'trash' ? view : 'all';
  return <ContentList view={known} />;
}
