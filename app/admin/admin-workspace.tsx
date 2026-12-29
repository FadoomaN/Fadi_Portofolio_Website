'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import './admin-ui.css';
import AboutBasicsEditor from './about-editor';
import ContactInbox from './contact-inbox';
import ContentSection from './content/content-section';
import FooterEditor from './footer-editor';
import MediaSection from './media/media-section';
import ExperienceEditor, { type ExperienceRecord } from './panels/career';
import ContactEditor, { type PublicContactRecord } from './panels/contact';
import Overview from './panels/overview';
import ProfileEditor, { type ProfileRecord } from './panels/profile';
import SecurityCenter from './security-center';
import ThreadsSection from './threads/threads-section';
import { confirmDiscard, useNavigationGuard } from './unsaved-changes';
import type { AboutRecord, AboutSectionRecord } from '@/lib/about';
import type { FooterSettings } from '@/lib/footer';
import type { Thread } from '@/lib/content';

export type PanelId = 'overview' | 'content' | 'media' | 'profile' | 'about' | 'threads' | 'career' | 'contact' | 'security';

type AdminWorkspaceProps = {
  experiences: ExperienceRecord[];
  threads: Thread[];
  categories: {id:string;name:string}[];
  threadCount: number;
  /** Panels whose content could not be loaded. */
  unavailable?: PanelId[];
  about: AboutRecord | null;
  aboutSections: AboutSectionRecord[];
  publicContact: PublicContactRecord | null;
  experienceCount: number;
  profile: ProfileRecord | null;
  footer: FooterSettings | null;
};

const panels: Array<{ id: PanelId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'content', label: 'Content' },
  { id: 'media', label: 'Media' },
  { id: 'profile', label: 'Profile' },
  { id: 'about', label: 'About' },
  { id: 'threads', label: 'Threads' },
  { id: 'career', label: 'Career' },
  { id: 'contact', label: 'Contact' },
  { id: 'security', label: 'Security' },
];
const menuItems = panels.map((panel, position) => ({ ...panel, index: String(position + 1).padStart(2, '0') }));

type LoadedPanelProps = { name: string; isUnavailable: boolean; onRetry: () => void; children: ReactNode };

/** An editor stays closed until its content has loaded. A later refresh that fails leaves an open editor as it is. */
function LoadedPanel({ name, isUnavailable, onRetry, children }: LoadedPanelProps) {
  const [opened, setOpened] = useState<ReactNode>(null);
  if (!isUnavailable && opened !== children) setOpened(children);
  if (!isUnavailable) return children;
  return opened ?? (
    <div className="admin-unavailable" role="alert">
      <h2>{name} could not be loaded</h2>
      <p>Your content is unchanged. The editor stays closed so that nothing is saved over it.</p>
      <button type="button" className="admin-button is-primary" onClick={onRetry}>Try again</button>
    </div>
  );
}

export default function AdminWorkspace({
  experiences,
  threads,
  categories,
  threadCount,
  unavailable = [],
  about,
  aboutSections,
  publicContact,
  experienceCount,
  profile,
  footer,
}: AdminWorkspaceProps) {
  const router = useRouter();
  const pathname = usePathname();
  const pathSegments = pathname.split('/').filter(Boolean);
  const requestedPanel = (pathSegments[0] || 'overview') as PanelId;
  const activePanel = menuItems.some((item) => item.id === requestedPanel)
    ? requestedPanel
    : 'overview';
  const [compactMenuOpen, setCompactMenuOpen] = useState(false);
  const compactToggleRef = useRef<HTMLButtonElement>(null);
  useNavigationGuard();
  const activeItem = menuItems.find((item) => item.id === activePanel) ?? menuItems[0];
  const choosePanel = (id: PanelId) => {
    if (id !== activePanel && !confirmDiscard()) return;
    router.push(id === 'overview' ? '/' : `/${id}`);
    // The layout holds the data and stays when the address changes.
    router.refresh();
    setCompactMenuOpen(false);
  };

  return (
    <section className="admin-workspace" aria-label="Administrator workspace">
      <div className="admin-compact-navigation" onKeyDown={event => { if (event.key === 'Escape' && compactMenuOpen) { setCompactMenuOpen(false); compactToggleRef.current?.focus(); } }}>
        <button ref={compactToggleRef} type="button" className="admin-compact-toggle" aria-expanded={compactMenuOpen} aria-controls="admin-compact-menu" onClick={() => setCompactMenuOpen(open => !open)}>
          ADMIN / {activeItem.label} <span className="admin-compact-caret" aria-hidden="true">▾</span>
        </button>
        <nav id="admin-compact-menu" className={`admin-compact-menu${compactMenuOpen ? ' is-open' : ''}`} aria-label="Admin modules" aria-hidden={!compactMenuOpen} inert={!compactMenuOpen}>
          {menuItems.map(item => <button type="button" key={item.id} aria-current={activePanel === item.id ? 'page' : undefined} onClick={() => choosePanel(item.id)}>{item.label}</button>)}
          <form action="/api/auth/logout" method="post"><button type="submit">Sign out</button></form>
        </nav>
      </div>
      <aside className="admin-sidebar">
        <div className="admin-sidebar-brand">
          <span className="admin-brand-mark" aria-hidden="true" />
          <div>
            <strong>CONTROL</strong>
            <small>NODE / 001</small>
          </div>
        </div>

        <nav className="admin-sidebar-menu" aria-label="Admin modules">
          {menuItems.map((item) => (
            <button
              className={activePanel === item.id ? 'is-active' : ''}
              type="button"
              aria-current={activePanel === item.id ? 'page' : undefined}
              aria-label={`Open ${item.label} window`}
              onClick={() => choosePanel(item.id)}
              key={item.id}
            >
              <span>{item.index}</span>
              <strong>{item.label}</strong>
              <i aria-hidden="true">↗</i>
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <span className="admin-session-label">Admin session</span>
          <form action="/api/auth/logout" method="post">
            <button type="submit">Sign out</button>
          </form>
        </div>
      </aside>

      <div className="admin-window">
        <header className="admin-window-bar">
          <span>{activeItem.index} / {activeItem.label}</span>
          <div className="admin-window-controls" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        </header>

        <div className="admin-window-view" key={activePanel}>
          {activePanel === 'overview' && unavailable.length > 0 && (
            <p role="alert" className="admin-unavailable">Could not be loaded: {unavailable.map((id) => menuItems.find((item) => item.id === id)?.label).join(', ')}. The numbers below may be incomplete.</p>
          )}
          {activePanel === 'overview' && <Overview experienceCount={experienceCount} threads={threads} threadCount={threadCount} />}

          <LoadedPanel name={activeItem.label} isUnavailable={unavailable.includes(activePanel)} onRetry={() => router.refresh()}>

            {activePanel === 'profile' && (
              <div className="admin-module-window admin-profile-window"><div className="admin-module-heading"><div><span>Public identity</span><h2>Profile</h2></div></div><ProfileEditor profile={profile} /><FooterEditor settings={footer} /></div>
            )}

            {activePanel === 'about' && (
              <div className="admin-module-window admin-about-window"><AboutBasicsEditor about={about} sections={aboutSections} /></div>
            )}

            {activePanel === 'threads' && (
              <ThreadsSection path={pathSegments.slice(1)} initialThreads={threads} initialCategories={categories} />
            )}

            {activePanel === 'career' && (
              <div className="admin-module-window admin-experience-window">
                <div className="admin-module-heading">
                  <div><span>Career module</span><h2>Career</h2></div>
                  <strong>{String(experienceCount).padStart(2, '0')}</strong>
                </div>
                <ExperienceEditor experiences={experiences} />
              </div>
            )}

            {activePanel === 'contact' && (
              <div className="admin-module-window admin-contact-window"><div className="admin-module-heading"><div><span>Public channel</span><h2>Contact</h2></div></div><ContactEditor contact={publicContact} /><ContactInbox /></div>
            )}
          </LoadedPanel>

          {activePanel === 'content' && <ContentSection path={pathSegments.slice(1)} threads={threads} />}

          {activePanel === 'media' && <MediaSection />}

          {activePanel === 'security' && (
            <div className="admin-module-window admin-security-window"><div className="admin-module-heading"><div><span>Security module</span><h2>Security</h2></div></div><SecurityCenter /></div>
          )}
        </div>
      </div>
    </section>
  );
}
