'use client';

import RestorePanel from '../restore/restore-panel';
import ActivityPanel from './activity';
import StatusPanel from './status';

/** Shows what the address names: `/status`, `/status/activity` or `/status/restore`. */
export default function StatusSection({ path: [view] }: { path: string[] }) {
  if (view === 'activity') return <ActivityPanel />;
  if (view === 'restore') return <RestorePanel />;
  return <StatusPanel />;
}
