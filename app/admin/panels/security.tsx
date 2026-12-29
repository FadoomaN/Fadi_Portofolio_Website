'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserSupabaseClient } from '@/lib/supabase/browser';
import { Screen, Section } from '../components/screen';
import { FieldFrame } from '../components/field';
import { formatMoment } from '../content/content-kinds';
import { useAction } from '../use-action';

type Factor = { id: string; friendly_name?: string; created_at: string };
type Account = { email: string; isVerified: boolean; factors: Factor[] };
type Supabase = ReturnType<typeof createBrowserSupabaseClient>;

const MIN_PASSWORD = 12;

async function loadAccount(supabase: Supabase): Promise<Account> {
  const [user, factors, level] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.mfa.listFactors(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  const error = user.error ?? factors.error ?? level.error;
  if (error) throw error;
  return {
    email: user.data.user?.email ?? '',
    isVerified: level.data?.currentLevel === 'aal2',
    factors: factors.data?.totp ?? [],
  };
}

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
      <Sessions supabase={supabase} />
    </Screen>
  );
}

function Outcome({ action: { error, notice } }: { action: ReturnType<typeof useAction> }) {
  return (
    <div className="is-wide">
      <p className="admin-save-error" role="alert">
        {error}
      </p>
      <p className="admin-save-notice" role="status">
        {notice}
      </p>
    </div>
  );
}

function Password({ supabase }: { supabase: Supabase }) {
  const action = useAction();
  const change = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const [current, next, repeated] = ['current', 'next', 'repeated'].map((name) => String(data.get(name)));
    if (next.length < MIN_PASSWORD) {
      action.fail(`Use at least ${MIN_PASSWORD} characters.`);
      return;
    }
    if (next !== repeated) {
      action.fail('The two new passwords are not the same.');
      return;
    }
    void action.run(async () => {
      const { error } = await supabase.auth.updateUser({ password: next, current_password: current } as Parameters<
        typeof supabase.auth.updateUser
      >[0]);
      if (error) throw error;
      form.reset();
      return 'Password changed.';
    });
  };
  const field = (label: string, name: string, autoComplete: string) => (
    <label className="admin-field">
      <span>{label}</span>
      <input name={name} type="password" autoComplete={autoComplete} required />
    </label>
  );
  return (
    <form onSubmit={change} noValidate>
      <Section title="Password" description={`At least ${MIN_PASSWORD} characters.`}>
        <div className="is-wide">{field('Current password', 'current', 'current-password')}</div>
        {field('New password', 'next', 'new-password')}
        {field('New password again', 'repeated', 'new-password')}
        <div className="admin-actions is-wide">
          <button type="submit" className="admin-button" disabled={action.busy}>
            Change password
          </button>
        </div>
        <Outcome action={action} />
      </Section>
    </form>
  );
}

function Authenticators({
  supabase,
  factors,
  onChanged,
}: {
  supabase: Supabase;
  factors: Factor[];
  onChanged: () => Promise<void>;
}) {
  const [pending, setPending] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const action = useAction();

  const add = () =>
    void action.run(async () => {
      // One that was never confirmed keeps its name taken. Only "all" lists those.
      const { data: current, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) throw listError;
      for (const { id } of current.all.filter(
        (factor) => factor.factor_type === 'totp' && factor.status !== 'verified',
      )) {
        const { error } = await supabase.auth.mfa.unenroll({ factorId: id });
        if (error) throw error;
      }
      const names = current.totp.map(({ friendly_name: name }) => name);
      let number = 1;
      const nameOf = () => (number === 1 ? 'Portfolio admin' : `Portfolio admin ${number}`);
      while (names.includes(nameOf())) number += 1;
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: nameOf() });
      if (error) throw error;
      setPending({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    });
  const confirm = (event: FormEvent) => {
    event.preventDefault();
    void action.run(async () => {
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: pending!.id, code });
      if (error) throw error;
      setPending(null);
      setCode('');
      await onChanged();
      return 'The authenticator works from now on.';
    });
  };
  const remove = (id: string) => {
    if (!window.confirm('Remove this authenticator? Its codes stop working.')) return;
    void action.run(async () => {
      const { error } = await supabase.auth.mfa.unenroll({ factorId: id });
      if (error) throw error;
      await onChanged();
      return 'Authenticator removed.';
    });
  };

  return (
    <Section
      title="Authenticator apps"
      description="A second one, on another device, lets you in when the first is lost. The last one can’t be removed."
      actions={
        !pending && (
          <button type="button" className="admin-button" disabled={action.busy} onClick={add}>
            Add an authenticator
          </button>
        )
      }
    >
      <ul className="admin-plain-list is-wide">
        {factors.map(({ id, friendly_name: name, created_at: createdAt }) => (
          <li key={id}>
            <span>
              <strong>{name || 'Authenticator'}</strong> added {formatMoment(createdAt)}
            </span>
            <button
              type="button"
              className="admin-button"
              disabled={action.busy || factors.length <= 1}
              onClick={() => remove(id)}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      {pending && (
        <form className="admin-enrollment is-wide" onSubmit={confirm} noValidate>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pending.qr} alt="QR code for the authenticator app" />
          <div className="admin-fields">
            <p className="is-wide">
              Scan the code with your authenticator app, or type this key: <code>{pending.secret}</code>
            </p>
            <FieldFrame label="Code from the app">
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
              />
            </FieldFrame>
            <div className="admin-actions is-wide">
              <button type="submit" className="admin-button is-primary" disabled={action.busy || code.length !== 6}>
                Confirm
              </button>
              <button
                type="button"
                className="admin-button"
                disabled={action.busy}
                onClick={() => {
                  setPending(null);
                  setCode('');
                  action.clear();
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}
      <Outcome action={action} />
    </Section>
  );
}

function Sessions({ supabase }: { supabase: Supabase }) {
  const router = useRouter();
  const action = useAction();
  const signOut = (scope: 'local' | 'others' | 'global') => {
    if (
      scope !== 'local' &&
      !window.confirm(scope === 'others' ? 'Sign out every other device?' : 'Sign out every device, this one included?')
    )
      return;
    void action.run(async () => {
      const { error } = await supabase.auth.signOut({ scope });
      if (error) throw error;
      if (scope === 'others') return 'Every other device is signed out.';
      router.push('/login');
      router.refresh();
    });
  };
  return (
    <Section title="Signed-in devices" description="Use this when you signed in somewhere else and forgot to sign out.">
      <div className="admin-actions is-wide">
        <button type="button" className="admin-button" disabled={action.busy} onClick={() => signOut('local')}>
          Sign out this device
        </button>
        <button type="button" className="admin-button" disabled={action.busy} onClick={() => signOut('others')}>
          Sign out other devices
        </button>
        <button type="button" className="admin-button" disabled={action.busy} onClick={() => signOut('global')}>
          Sign out everywhere
        </button>
      </div>
      <Outcome action={action} />
    </Section>
  );
}
