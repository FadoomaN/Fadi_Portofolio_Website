'use client';

import type { FormEvent } from 'react';
import { Section } from '../components/screen';
import { useAction } from '../use-action';
import type { Supabase } from './account';
import Outcome from './outcome';

const MIN_PASSWORD = 12;

export default function Password({ supabase }: { supabase: Supabase }) {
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
