'use client';

import { useState, type FormEvent } from 'react';
import { FieldFrame } from '../components/field';
import { Section } from '../components/screen';
import { formatMoment } from '../content/content-kinds';
import { useAction } from '../use-action';
import type { Factor, Supabase } from './account';
import Outcome from './outcome';

export default function Authenticators({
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
