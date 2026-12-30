import type { Metadata } from 'next';
import { headers } from 'next/headers';
import './globals.css';
import { siteSharing } from '@/lib/sharing-metadata';
import { loadSiteDetails } from '@/lib/site-settings';
import { SITE_URL } from '@/lib/site-url';
import { THEME_SCRIPT } from './theme-script';

export async function generateMetadata(): Promise<Metadata> {
  const site = await loadSiteDetails();
  const title = site?.title || 'Fadi Al Hazim — Portfolio';
  const { description: sharedDescription, image } = await siteSharing();
  return {
    metadataBase: new URL(SITE_URL),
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
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    // The home page's own styles still ask whether its earlier intro was seen.
    <html lang="en" data-theme="dark" data-home-intro="seen" suppressHydrationWarning>
      <head>
        <link rel="alternate" type="application/rss+xml" title="Fadi Al Hazim" href="/feed.xml" />
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
