'use client';

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import './admin-ui.css';
import './content/content.css';
import './motion.css';
import AboutEditor from './about-editor';
import { MenuIcon } from './components/menu-icon';
import QuickSearch from './quick-search';
import ThemeSwitch from './components/theme-switch';
import ContentSection from './content/content-section';
import MediaSection from './media/media-section';
import CareerPanel from './career/career-panel';
import CommentsSection from './comments/comments-section';
import ContactPanel, { type PublicContactRecord } from './panels/contact';
import HomePanel from './panels/home';
import MessagesPanel from './panels/messages';
import NotesPanel from './panels/notes';
import PageViewsPanel from './page-views/page-views-panel';
import Overview from './panels/overview';
import PageTextsPanel from './panels/page-texts';
import ProfileEditor from './panels/profile';
import ProjectsSection from './projects/projects-section';
import SecurityPanel from './security/security-panel';
import Shortcuts from './shortcuts/shortcuts';
import SiteMenuPanel from './panels/site-menu';
import StatusSection from './panels/status-section';
import NewsletterSection from './newsletter/newsletter-section';
import LogoPanel from './panels/logo';
import NotificationsPanel from './panels/notifications';
import WebsitePanel from './panels/website';
import ThreadsSection from './threads/threads-section';
import { confirmDiscard, useNavigationGuard } from './unsaved-changes';
import type { FooterSettings } from '@/lib/footer';
import type { Thread } from '@/lib/content';

const MENU = [
  {
    name: '',
    panels: [
      { id: 'overview', label: 'Overview' },
      { id: 'messages', label: 'Messages' },
      { id: 'comments', label: 'Comments' },
      { id: 'notes', label: 'Private notes' },
      { id: 'views', label: 'Page views' },
    ],
  },
  {
    name: 'Publish',
    panels: [
      { id: 'content', label: 'Content' },
      { id: 'projects', label: 'Projects' },
      { id: 'threads', label: 'Journey threads' },
      { id: 'media', label: 'Media' },
      { id: 'newsletter', label: 'Newsletter' },
    ],
  },
  {
    name: 'Pages',
    panels: [
      { id: 'home', label: 'Home page' },
      { id: 'texts', label: 'Page texts' },
      { id: 'profile', label: 'Profile' },
      { id: 'about', label: 'About' },
      { id: 'career', label: 'Career' },
      { id: 'contact', label: 'Contact' },
    ],
  },
  {
    name: 'Owner',
    panels: [
      { id: 'logo', label: 'Logo' },
      { id: 'website', label: 'Website' },
      { id: 'notifications', label: 'Notifications' },
      { id: 'security', label: 'Security' },
      { id: 'status', label: 'System status' },
    ],
  },
] as const;
const PANELS = MENU.flatMap(({ panels }) => [...panels]);

export type PanelId = (typeof PANELS)[number]['id'];

type AdminWorkspaceProps = {
  threads: Thread[];
  categories: { id: string; name: string }[];
  /** Panels whose content could not be loaded. */
  unavailable?: PanelId[];
  publicContact: PublicContactRecord | null;
  footer: FooterSettings | null;
};

type LoadedPanelProps = { name: string; isUnavailable: boolean; onRetry: () => void; children: ReactNode };

/** An editor stays closed until its content has loaded. A later refresh that fails leaves an open editor as it is. */
function LoadedPanel({ name, isUnavailable, onRetry, children }: LoadedPanelProps) {
  const [opened, setOpened] = useState<ReactNode>(null);
  if (!isUnavailable && opened !== children) setOpened(children);
  if (!isUnavailable) return children;
  return (
    opened ?? (
      <div className="admin-unavailable" role="alert">
        <h2>{name} could not be loaded</h2>
        <p>Your content is unchanged. The editor stays closed so that nothing is saved over it.</p>
        <button type="button" className="admin-button is-primary" onClick={onRetry}>
          Try again
        </button>
      </div>
    )
  );
}

export default function AdminWorkspace({
  threads,
  categories,
  unavailable = [],
  publicContact,
  footer,
}: AdminWorkspaceProps) {
  const router = useRouter();
  const [section = 'overview', ...path] = usePathname().split('/').filter(Boolean);
  const active = PANELS.find(({ id }) => id === section) ?? PANELS[0];
  // A project and its logs are edited under Content, but belong to Projects.
  const chosen = section === 'content' && ['project', 'devlog'].includes(path[0]) && path[1] ? 'projects' : active.id;
  const [isMenuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const address = path.join('/');
  useNavigationGuard();
  // Another page starts at its top.
  useEffect(() => {
    view.current?.scrollTo?.(0, 0);
  }, [active.id, address]);

  const choose = (event: MouseEvent, target: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!confirmDiscard()) return;
    setMenuOpen(false);
    router.push(target);
    // The layout holds the data and stays when the address changes.
    router.refresh();
  };

  return (
    <section className="admin-workspace" aria-label="Administrator workspace">
      <Shortcuts />
      <header className="admin-topbar">
        <button
          ref={menuButton}
          type="button"
          className="admin-button"
          aria-expanded={isMenuOpen}
          aria-controls="admin-menu"
          onClick={() => setMenuOpen(!isMenuOpen)}
        >
          Menu
        </button>
        <strong>{PANELS.find(({ id }) => id === chosen)?.label}</strong>
      </header>
      <aside
        id="admin-menu"
        className={`admin-sidebar${isMenuOpen ? ' is-open' : ''}`}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && isMenuOpen) {
            setMenuOpen(false);
            menuButton.current?.focus();
          }
        }}
      >
        <p className="admin-brand">Fadi Al Hazim</p>
        <QuickSearch pages={PANELS} threads={threads} />
        <nav aria-label="Admin pages">
          {MENU.map(({ name, panels }) => (
            <div key={name} role="group" aria-label={name || undefined}>
              {name && <h2>{name}</h2>}
              {panels.map(({ id, label }) => {
                const target = id === 'overview' ? '/' : `/${id}`;
                return (
                  <a
                    key={id}
                    href={target}
                    aria-current={chosen === id ? 'page' : undefined}
                    onClick={(event) => choose(event, target)}
                  >
                    <MenuIcon name={id} />
                    {label}
                  </a>
                );
              })}
            </div>
          ))}
        </nav>
        <footer>
          <a href="https://fadialhazim.com" target="_blank" rel="noreferrer">
            View the website
          </a>
          <ThemeSwitch />
          <form action="/api/auth/logout" method="post">
            <button type="submit">Sign out</button>
          </form>
        </footer>
      </aside>

      <div className="admin-view" ref={view} key={active.id}>
        {active.id === 'overview' && unavailable.length > 0 && (
          <p role="alert" className="admin-unavailable">
            Could not be loaded: {unavailable.map((id) => PANELS.find((panel) => panel.id === id)?.label).join(', ')}.
          </p>
        )}
        {active.id === 'overview' && <Overview />}
        {active.id === 'messages' && <MessagesPanel />}
        {active.id === 'content' && <ContentSection path={path} threads={threads} />}
        {active.id === 'projects' && <ProjectsSection path={path} />}
        {active.id === 'newsletter' && <NewsletterSection path={path} />}
        {active.id === 'media' && <MediaSection />}
        {active.id === 'comments' && <CommentsSection path={path} />}
        {active.id === 'notes' && <NotesPanel />}
        {active.id === 'views' && <PageViewsPanel />}
        {active.id === 'status' && <StatusSection path={path} />}
        {active.id === 'home' && <HomePanel />}
        {active.id === 'texts' && (path[0] === 'menu' ? <SiteMenuPanel /> : <PageTextsPanel />)}
        {active.id === 'profile' && <ProfileEditor />}
        {active.id === 'about' && <AboutEditor />}
        {active.id === 'career' && <CareerPanel />}
        {active.id === 'logo' && <LogoPanel />}
        {active.id === 'notifications' && <NotificationsPanel />}
        {active.id === 'website' && <WebsitePanel />}
        {active.id === 'security' && <SecurityPanel />}
        <LoadedPanel
          name={active.label}
          isUnavailable={unavailable.includes(active.id)}
          onRetry={() => router.refresh()}
        >
          {active.id === 'threads' && (
            <ThreadsSection path={path} initialThreads={threads} initialCategories={categories} />
          )}
          {active.id === 'contact' && <ContactPanel contact={publicContact} footer={footer} />}
        </LoadedPanel>
      </div>
    </section>
  );
}
