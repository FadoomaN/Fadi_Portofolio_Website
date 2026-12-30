'use client';

import { Section } from '../components/screen';
import { formatMoment } from '../content/content-kinds';
import { Loading, useLoaded } from '../use-loaded';

type SignIn = {
  id: string;
  at: string;
  /** False when the password was right but no code was entered. */
  hasCode: boolean;
  address: string | null;
  place: string | null;
  browser: string | null;
};

export default function SignIns() {
  const { result, error, retry } = useLoaded<{ signIns: SignIn[] }>('/api/admin/sign-ins');
  return (
    <Section
      title="Latest sign-ins"
      description="You get a mail about each one. If you don’t recognise one, sign out everywhere and choose a new password."
    >
      <div className="is-wide">
        {result ? (
          <ul className="admin-plain-list">
            {result.signIns.map((signIn) => (
              <Entry key={signIn.id} {...signIn} />
            ))}
          </ul>
        ) : (
          <Loading error={error} retry={retry} />
        )}
        {result && !result.signIns.length && <p className="content-quiet">None are recorded yet.</p>}
        <p className="content-quiet">
          The place is a guess from the IP address.{' '}
          <a href="https://db-ip.com" target="_blank" rel="noreferrer">
            IP geolocation by DB-IP
          </a>
        </p>
      </div>
    </Section>
  );
}

function Entry({ at, hasCode, address, place, browser }: SignIn) {
  return (
    <li className={hasCode ? undefined : 'is-warning'}>
      <span>
        <strong>{formatMoment(at)}</strong> {browser ?? 'Unknown browser'}
        {!hasCode && <em>Right password, but no code. They did not get in.</em>}
      </span>
      <span>
        {address ?? 'Unknown address'}, {place ?? 'unknown place'}
      </span>
    </li>
  );
}
