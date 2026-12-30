'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/app/components/icons';
import { switchTheme } from '@/app/theme';
import type { SitePage } from '@/lib/menu';
import Brand from './brand';
import { isWithin } from './navigation';
import QuickSearch from './quick-search';
import styles from './site-header.module.css';

export default function SiteHeader({ pages, githubUrl }: { pages: SitePage[]; githubUrl: string | null }) {
  const menu = pages.filter(({ visible }) => visible);
  const pathname = usePathname();
  const header = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (!isMenuOpen) return;
    const closeOutside = (event: Event) => {
      if (!header.current?.contains(event.target as Node)) setIsMenuOpen(false);
    };
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsMenuOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('keydown', closeWithEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('keydown', closeWithEscape);
    };
  }, [isMenuOpen]);

  return (
    <header
      ref={header}
      className={styles.header}
      data-over-image={pathname === '/' || undefined}
      data-menu-open={isMenuOpen || undefined}
    >
      <div className={`page-width ${styles.bar}`}>
        <Brand />
        <nav className={styles.navigation} id="navigation" aria-label="Main">
          {menu.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={isWithin(pathname, href) ? 'page' : undefined}
              onClick={() => setIsMenuOpen(false)}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className={styles.tools}>
          {githubUrl && (
            <a className={styles.tool} href={githubUrl} target="_blank" rel="noopener noreferrer" aria-label="GitHub">
              <Icon name="github" />
            </a>
          )}
          <button
            className={styles.tool}
            type="button"
            aria-label="Switch between light and dark"
            title="Light or dark"
            onClick={switchTheme}
          >
            <Icon name="sun" className={styles.sun} />
            <Icon name="moon" className={styles.moon} />
          </button>
          <QuickSearch pages={pages} onOpen={() => setIsMenuOpen(false)} />
          <button
            ref={menuButton}
            className={`${styles.tool} ${styles.menuButton}`}
            type="button"
            aria-label={isMenuOpen ? 'Close navigation' : 'Open navigation'}
            aria-controls="navigation"
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            <Icon name={isMenuOpen ? 'close' : 'menu'} />
          </button>
        </div>
      </div>
      <div className={styles.progress} aria-hidden="true" />
    </header>
  );
}
