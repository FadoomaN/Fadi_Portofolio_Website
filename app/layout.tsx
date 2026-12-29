import type { Metadata } from 'next';
import { headers } from 'next/headers';
import './globals.css';
import SiteFooter from './site-footer';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { loadPageTexts, loadSiteDetails } from '@/lib/site-settings';
import { normalizeFooterLinks, type FooterSettings } from '@/lib/footer';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

const SHARING_IMAGE = { url: '/og.png', width: 1200, height: 630, alt: 'Fadi Al Hazim — Creative Developer' };

export async function generateMetadata(): Promise<Metadata> {
  const site = await loadSiteDetails();
  const title = site?.title || 'Fadi Al Hazim — Portfolio';
  const sharedDescription = site?.description || 'Creative developer in Sweden.';
  const image = site?.image ? { url: site.image.src, alt: site.image.alt } : SHARING_IMAGE;
  return {
    metadataBase: new URL(siteUrl),
    title,
    description: site?.description || 'The portfolio of Fadi Al Hazim, creative developer in Sweden.',
    openGraph: { title, description: sharedDescription, type: 'website', url: '/', images: [image] },
    twitter: { card: 'summary_large_image', title, description: sharedDescription, images: [image] },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let footer: FooterSettings | null = null;
  try {
    const db = await createServerSupabaseClient();
    const { data } = await db.from('site_footer_settings').select('id, links, updated_at').eq('id', 1).maybeSingle();
    if (data) footer = { id: data.id, links: normalizeFooterLinks(data.links), updated_at: data.updated_at };
  } catch {
    footer = null;
  }
  const { footer: texts } = await loadPageTexts();
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var r=document.documentElement;var m=localStorage.getItem('portfolio-theme');m=m==='dark'||m==='light'?m:'system';var d=m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);r.dataset.theme=d?'dark':'light';r.dataset.themeMode=m;if(location.pathname==='/'){var k='portfolio-home-intro-seen';var s=sessionStorage.getItem(k)||matchMedia('(prefers-reduced-motion: reduce)').matches;r.dataset.homeIntro=s?'seen':'show';if(!s)sessionStorage.setItem(k,'1');}}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        {children}
        <SiteFooter settings={footer} texts={texts} />
      </body>
    </html>
  );
}
