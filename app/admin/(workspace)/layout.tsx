import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { recordSignIn } from '@/lib/server/sign-ins';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import AdminWorkspace, { type PanelId } from '../admin-workspace';

export const dynamic = 'force-dynamic';

/**
 * Holds the workspace, so that moving between addresses and refreshing never replaces an open editor.
 * A crafted request can skip a layout. A page below it that loads data must check the owner itself.
 */
export default async function AdminLayout() {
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

  const [{ data: factors }, { data: assurance }] = await Promise.all([
    supabase.auth.mfa.listFactors(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  const hasVerifiedAuthenticator = factors?.totp.some((factor) => factor.status === 'verified');

  // A password-only session never reaches the private control surface.
  if (!hasVerifiedAuthenticator || assurance?.currentLevel !== 'aal2') {
    redirect('/authenticator');
  }

  const [{ data: token }, requestHeaders] = await Promise.all([supabase.auth.getClaims(), headers()]);
  // Copied, because a page cannot read its request once it is sent.
  const sentHeaders = new Headers(requestHeaders);
  after(() => recordSignIn(sentHeaders, token?.claims.session_id, true));

  const [contactResult, threadResult, categoryResult, footerResult] = await Promise.all([
    supabase
      .from('public_contact_settings')
      .select('id, email, phone_number, show_email, show_phone, github_url, linkedin_url, cv_url, updated_at')
      .eq('id', 1)
      .maybeSingle(),
    supabase
      .from('threads')
      .select(
        'id, title, slug, destination, category, description, technical_description, cover_media_reference, cover_position_x, cover_position_y, github_url, live_url, tags, status, featured, sort_order, comments_enabled, updated_at',
      )
      .eq('destination', 'journey')
      .order('sort_order')
      .order('created_at'),
    supabase.from('journey_categories').select('id,name').order('sort_order').order('name'),
    supabase.from('site_footer_settings').select('id, links, updated_at').eq('id', 1).maybeSingle(),
  ]);

  // An editor opened without its content would save empty fields over the real ones.
  const unavailable: PanelId[] = [
    ...(threadResult.error || categoryResult.error ? ['threads' as const] : []),
    ...(contactResult.error || footerResult.error ? ['contact' as const] : []),
  ];

  return (
    <main className="admin-canvas">
      <AdminWorkspace
        threads={threadResult.data ?? []}
        categories={categoryResult.data ?? []}
        unavailable={unavailable}
        publicContact={contactResult.data}
        footer={footerResult.data}
      />
    </main>
  );
}
