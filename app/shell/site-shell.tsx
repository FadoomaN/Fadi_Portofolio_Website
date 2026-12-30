import type { ReactNode } from 'react';
import { LogoProvider } from '@/app/components/logo';
import { fontVariables } from '@/app/fonts';
import { currentAnnouncement, loadPages, loadPageTexts, loadSiteDetails } from '@/lib/site-settings';
import { loadFooterLinks } from '@/lib/footer-links';
import Announcement from './announcement';
import EditShortcut from './edit-shortcut';
import HiddenGame from './hidden-game';
import SiteFooter from './site-footer';
import SiteHeader from './site-header';

/** What surrounds every public page. */
export default async function SiteShell({ children }: { children: ReactNode }) {
  const [site, texts, links, pages] = await Promise.all([
    loadSiteDetails(),
    loadPageTexts(),
    loadFooterLinks(),
    loadPages(),
  ]);
  const announcement = currentAnnouncement(site);
  const github = links.find(({ icon }) => icon === 'github');

  return (
    <LogoProvider logo={site?.logo ?? null}>
      <div className={`site ${fontVariables}`} id="top">
        <a className="skip-link" href="#content">
          Skip to content
        </a>
        {announcement && <Announcement {...announcement} />}
        <SiteHeader pages={pages} githubUrl={github?.url ?? null} />
        <main id="content" tabIndex={-1}>
          {children}
        </main>
        <SiteFooter links={links} texts={texts.footer} />
        <HiddenGame />
        <EditShortcut />
      </div>
    </LogoProvider>
  );
}
