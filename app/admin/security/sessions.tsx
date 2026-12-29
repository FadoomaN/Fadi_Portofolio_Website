'use client';

import { useRouter } from 'next/navigation';
import { Section } from '../components/screen';
import { useAction } from '../use-action';
import type { Supabase } from './account';
import Outcome from './outcome';

export default function Sessions({ supabase }: { supabase: Supabase }) {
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
