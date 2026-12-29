import type { Metadata } from 'next';
import SiteHeader from '../site-header';
import CircuitDivider from '../circuit-divider';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import ContactForm from './contact-form';
import { headers } from 'next/headers';
import AdminScreen from '../admin/admin-screen';

export const metadata: Metadata = {
  title: 'Contact — Fadi Al Hazim',
  description: 'Contact Fadi Al Hazim.',
};

type PublicContact = Record<'email' | 'phone_number' | 'github_url' | 'linkedin_url' | 'cv_url', string | null>;

export default async function ContactPage() {
  const host = (await headers()).get('host')?.split(':')[0];
  if (host === 'admin.fadialhazim.com') return <AdminScreen />;
  const { data } = await (await createServerSupabaseClient())
    .rpc('get_public_contact')
    .maybeSingle<PublicContact>();
  const hasContactLinks = Boolean(data && Object.values(data).some(Boolean));
  return (
    <>
      <SiteHeader revealImmediately activeHref="/contact" />
      <CircuitDivider />
      <main className="placeholder-canvas contact-canvas">
        <section className="placeholder-shell contact-shell" aria-labelledby="contact-title">
          <div className="contact-intro">
            <p className="placeholder-kicker">06 / Open channel</p>
            <h1 id="contact-title">CONTACT</h1>
            <p className="placeholder-copy">Have a project, technical question, or professional opportunity in mind? Send a message and I will get back to you.</p>
            {hasContactLinks && <div className="placeholder-links" aria-label="Contact links">
              {data?.email && <a href={`mailto:${data.email}`}>{data.email}</a>}
              {data?.phone_number && <a href={`tel:${data.phone_number}`}>{data.phone_number}</a>}
              {data?.github_url && <a href={data.github_url}>GitHub</a>}
              {data?.linkedin_url && <a href={data.linkedin_url}>LinkedIn</a>}
              {data?.cv_url && <a href={data.cv_url}>CV / Resume</a>}
            </div>}
          </div>
          <ContactForm siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} />
        </section>
      </main>
    </>
  );
}
