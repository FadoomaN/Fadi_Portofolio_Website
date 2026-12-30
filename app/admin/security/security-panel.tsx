'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createBrowserSupabaseClient } from '@/lib/supabase/browser';
import { Screen, Section } from '../components/screen';
import { loadAccount, type Account } from './account';
import Authenticators from './authenticators';
import Password from './password';
import SignIns from './sign-ins';
import Sessions from './sessions';

export default function SecurityPanel() {
  const supabase = useMemo(() => createBrowserSupabaseClient(), []);
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(
    () =>
      loadAccount(supabase).then(
        (loaded) => {
          setError('');
          setAccount(loaded);
        },
        () => setError('Your account could not be loaded. Check the connection and try again.'),
      ),
    [supabase],
  );
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen title="Security" description="Your password, authenticator apps, and the devices that are signed in.">
      {error && (
        <div className="content-message is-problem" role="alert">
          <p>{error}</p>
          <button type="button" className="admin-button" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      <Section title="Account">
        <dl className="admin-facts is-wide">
          <div>
            <dt>Email</dt>
            <dd>{account?.email ?? 'Loading…'}</dd>
          </div>
          <div>
            <dt>This sign-in</dt>
            <dd>{!account ? 'Loading…' : account.isVerified ? 'Confirmed with an authenticator' : 'Password only'}</dd>
          </div>
        </dl>
      </Section>
      <Password supabase={supabase} />
      {account && <Authenticators supabase={supabase} factors={account.factors} onChanged={load} />}
      <SignIns />
      <Sessions supabase={supabase} />
    </Screen>
  );
}
