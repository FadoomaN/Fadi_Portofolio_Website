import type { IconName } from '@/app/components/icons';
import { result } from '@/lib/server/query';
import { createServerSupabaseClient } from '@/lib/supabase/server';

type PublicContact = Record<'email' | 'phone_number' | 'github_url' | 'linkedin_url' | 'cv_url', string | null>;

export type ContactLink = { label: string; address: string; icon: IconName };

/** The ways to reach the owner that they have chosen to show. */
export async function loadContactLinks(): Promise<ContactLink[]> {
  const db = await createServerSupabaseClient();
  const contact = result(await db.rpc('get_public_contact').maybeSingle<PublicContact>());
  if (!contact) return [];
  const { email, phone_number: phone, linkedin_url: linkedin, github_url: github, cv_url: cv } = contact;
  const links: ContactLink[] = [];
  if (email) links.push({ label: email, address: `mailto:${email}`, icon: 'mail' });
  if (phone) links.push({ label: phone, address: `tel:${phone}`, icon: 'phone' });
  if (linkedin) links.push({ label: 'LinkedIn', address: linkedin, icon: 'linkedin' });
  if (github) links.push({ label: 'GitHub', address: github, icon: 'github' });
  if (cv) links.push({ label: 'CV', address: cv, icon: 'document' });
  return links;
}
