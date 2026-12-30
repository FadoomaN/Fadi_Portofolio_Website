'use client';

import { useState } from 'react';
import DeleteButton from '../components/delete-button';
import { SelectField } from '../components/field';
import MailNotReady from '../components/mail-not-ready';
import { Screen, Section } from '../components/screen';
import { LoadedForm } from '../components/stored-form';
import { formatMoment } from '../content/content-kinds';
import { follow } from '../content/item-rows';
import { useAction } from '../use-action';
import { Loading, useLoaded } from '../use-loaded';
import {
  LETTER_LIST,
  NEWSLETTER,
  readers,
  removeReader,
  type Newsletter,
  type NewsSettings,
  type Reader,
} from './newsletter-api';

const FREQUENCIES = [
  ['weekly', 'Every Monday'],
  ['daily', 'Every day'],
  ['off', 'Never'],
] as const;

export default function ReaderList() {
  const { result, error, retry } = useLoaded<Newsletter>(NEWSLETTER);
  return (
    <Screen
      title="Readers and news"
      description="Who gets the newsletter, and how often news from Home goes out."
      actions={
        <a className="admin-button" href={LETTER_LIST} onClick={(event) => follow(event, LETTER_LIST)}>
          Back to letters
        </a>
      }
    >
      {!result && <Loading error={error} retry={retry} />}
      {result && !result.canSend && <MailNotReady />}
      {result && <NewsForm settings={result.settings} />}
      {result && <Readers stored={result.subscribers} />}
    </Screen>
  );
}

function NewsForm({ settings }: { settings: NewsSettings }) {
  return (
    <LoadedForm<NewsSettings> path={NEWSLETTER} loaded={settings} label="Save">
      {({ value, change, problemOf }) => (
        <Section
          title="News from Home"
          description="The website writes this letter itself, with what became new on Home since the last one."
        >
          <SelectField
            label="Send it"
            value={value.frequency}
            options={FREQUENCIES}
            problem={problemOf('frequency')}
            hint="It leaves at 08:00 Swedish time, and only when something is new."
            onChange={(frequency) => change({ frequency: frequency as NewsSettings['frequency'] })}
          />
        </Section>
      )}
    </LoadedForm>
  );
}

function Readers({ stored }: { stored: Reader[] }) {
  const [all, setAll] = useState(stored);
  const [search, setSearch] = useState('');
  const action = useAction();
  const confirmed = all.filter(({ confirmedAt }) => confirmedAt).length;
  const waiting = all.length - confirmed;
  const shown = all.filter(({ email }) => email.toLowerCase().includes(search.trim().toLowerCase()));

  const remove = (reader: Reader) =>
    void action.run(async () => {
      await removeReader(reader.id);
      setAll((current) => current.filter(({ id }) => id !== reader.id));
      return `${reader.email} gets no more letters.`;
    });

  return (
    <Section
      title="Readers"
      description={`${readers(confirmed)}${waiting ? `, and ${waiting} who have not opened the link in their mail yet` : ''}. Everyone can leave with the link in each mail.`}
    >
      <div className="is-wide">
        <p className="admin-save-error" role="alert">
          {action.error}
        </p>
        <p className="admin-save-notice" role="status">
          {action.notice}
        </p>
        {all.length > 0 && (
          <input
            type="search"
            className="admin-split-search reader-search"
            aria-label="Search readers"
            placeholder="Search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        )}
        <ul className="admin-plain-list">
          {shown.map((reader) => (
            <li key={reader.id}>
              <span>
                <strong>{reader.email}</strong>{' '}
                {reader.confirmedAt
                  ? `since ${formatMoment(reader.confirmedAt)}`
                  : `asked ${formatMoment(reader.createdAt)}, not confirmed`}
              </span>
              <DeleteButton
                kind="reader"
                title={reader.email}
                consequence="gets no more letters. They can subscribe again themselves."
                disabled={action.busy}
                onDelete={() => remove(reader)}
              />
            </li>
          ))}
        </ul>
        {!shown.length && (
          <p className="content-quiet">{all.length ? 'No address matches.' : 'Nobody subscribes yet.'}</p>
        )}
      </div>
    </Section>
  );
}
