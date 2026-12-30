'use client';

import { Screen, Section } from '../components/screen';
import { formatMoment, isKind, itemPath } from '../content/content-kinds';
import { follow } from '../content/item-rows';
import { Loading, useLoaded } from '../use-loaded';

type Part<Found = object> = ({ ok: true; ms: number } & Found) | { ok: false; ms: number };
type Diagnostics = {
  version: string | null;
  checkedAt: string;
  database: Part;
  storage: Part;
  media: Part<{ files: number; bytes: number; withoutDescription: { id: string; name: string }[] }>;
  links: Part<{ broken: { kind: string; id: string | null; title: string; href: string }[] }>;
  schedule: Part<{ running: boolean; lastRunAt: string | null }>;
};

const FAILED = 'Could not be checked.';
const size = (bytes: number) =>
  bytes < 1_000_000 ? `${Math.ceil(bytes / 1000)} kB` : `${(bytes / 1_000_000).toFixed(1)} MB`;
const answered = (part: Part) => (part.ok ? `Works, answered in ${part.ms} ms` : 'Does not answer');

function editorOf(kind: string, id: string | null) {
  if (kind === 'thread') return `/threads/${id}`;
  return isKind(kind) && id ? itemPath(kind, id) : '/about';
}

export default function StatusPanel() {
  const { result, error, retry } = useLoaded<Diagnostics>('/api/admin/diagnostics');
  return (
    <Screen
      title="System status"
      description="Whether everything behind the website works, and what needs a look."
      actions={
        <>
          <a className="admin-button" href="/status/activity" onClick={(event) => follow(event, '/status/activity')}>
            Activity
          </a>
          {result && (
            <button type="button" className="admin-button" onClick={retry}>
              Check again
            </button>
          )}
        </>
      }
    >
      {result ? <Report {...result} /> : <Loading error={error} retry={retry} />}
      <Section
        title="Your own copy"
        description="All content with drafts and history, your settings, your notes and a list of the images. Messages and sign-in details are left out."
      >
        <div className="admin-actions is-wide">
          <a className="admin-button" href="/api/admin/export" download>
            Download a copy
          </a>
          <a className="admin-button" href="/status/restore" onClick={(event) => follow(event, '/status/restore')}>
            Restore from a copy
          </a>
        </div>
      </Section>
    </Screen>
  );
}

function Report({ version, checkedAt, database, storage, media, links, schedule }: Diagnostics) {
  return (
    <>
      <Section title="Services" description={`Checked ${formatMoment(checkedAt)}.`}>
        <dl className="admin-facts is-wide">
          <div>
            <dt>Database</dt>
            <dd>{answered(database)}</dd>
          </div>
          <div>
            <dt>Image storage</dt>
            <dd>{answered(storage)}</dd>
          </div>
          <div>
            <dt>Scheduled publishing</dt>
            <dd>
              {!schedule.ok
                ? FAILED
                : schedule.running
                  ? 'Works'
                  : 'Has stopped. Items are not published at their time.'}
              {schedule.ok && schedule.lastRunAt && `, last run ${formatMoment(schedule.lastRunAt)}`}
            </dd>
          </div>
          <div>
            <dt>Version of the website</dt>
            <dd>{version?.slice(0, 7) ?? 'Not known'}</dd>
          </div>
        </dl>
      </Section>
      <Section title="Links that lead nowhere" description="Links between your own public pages.">
        {!links.ok && <p className="content-quiet">{FAILED}</p>}
        {links.ok && !links.broken.length && <p className="content-quiet">None.</p>}
        {links.ok && links.broken.length > 0 && (
          <ul className="admin-plain-list is-wide">
            {links.broken.map(({ kind, id, title, href }, index) => {
              const path = editorOf(kind, id);
              return (
                <li key={index}>
                  <span>
                    <a href={path} onClick={(event) => follow(event, path)}>
                      <strong>{title}</strong>
                    </a>{' '}
                    links to {href}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
      <Section title="Images">
        {!media.ok && <p className="content-quiet">{FAILED}</p>}
        {media.ok && (
          <>
            <p className="is-wide">
              {media.files} {media.files === 1 ? 'file' : 'files'}, {size(media.bytes)}.
            </p>
            {media.withoutDescription.length > 0 && (
              <p className="is-wide">
                {media.withoutDescription.length} without a description, which people who can’t see them need.{' '}
                <a href="/media" onClick={(event) => follow(event, '/media')}>
                  Open the media library
                </a>
              </p>
            )}
          </>
        )}
      </Section>
    </>
  );
}
