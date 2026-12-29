import { redirect } from 'next/navigation';
import SiteHeader from '../site-header';
import ResetPasswordForm from './reset-password-form';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export default async function ResetPasswordPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: membership } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!membership) redirect('/login');

  // The link proves access to the mailbox. An account with an authenticator needs that too.
  const { data: assurance } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (!assurance || assurance.currentLevel !== assurance.nextLevel) redirect('/authenticator?next=/reset-password');

  return (
    <>
      <SiteHeader revealImmediately />
      <main className="security-canvas">
        <ResetPasswordForm />
      </main>
    </>
  );
}
