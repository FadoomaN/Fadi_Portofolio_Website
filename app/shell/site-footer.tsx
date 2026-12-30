import Link from 'next/link';
import AccentStop from '@/app/components/accent-stop';
import Icon, { type IconName } from '@/app/components/icons';
import type { FooterLink } from '@/lib/footer';
import type { PageTexts } from '@/lib/page-texts';
import ClosingLine from './closing-line';
import styles from './site-footer.module.css';

/** The names of the icons that the owner chooses from, where they differ from the drawings. */
const iconFor = (icon: string) => (icon === 'email' ? 'mail' : icon) as IconName;

export default function SiteFooter({ links, texts }: { links: FooterLink[]; texts: PageTexts['footer'] }) {
  return (
    <footer className={styles.footer}>
      <div className="page-width">
        <div className={styles.identity}>
          <div>
            <Link className={styles.name} href="/">
              <AccentStop text="Fadi Al Hazim" />
            </Link>
            <p>{texts.tagline}</p>
          </div>
          {links.length > 0 && (
            <nav className={styles.links} aria-label="Social profiles">
              {links.map(({ id, url, label, icon, newTab }) => (
                <a
                  key={id}
                  href={url}
                  target={newTab ? '_blank' : undefined}
                  rel="noopener noreferrer"
                  aria-label={label}
                  data-label={label}
                >
                  <Icon name={iconFor(icon)} />
                </a>
              ))}
            </nav>
          )}
        </div>
        <div className={styles.base}>
          <small>© {new Date().getFullYear()} Fadi Al Hazim. All rights reserved.</small>
          <ClosingLine className={styles.closing}>
            <Icon name="code" />
            {texts.closing}
          </ClosingLine>
          <Link className={styles.privacy} href="/privacy">
            Privacy and cookies
          </Link>
          <a className={styles.top} href="#top">
            Back to top
          </a>
        </div>
      </div>
    </footer>
  );
}
