import Icon from '@/app/components/icons';
import type { ContactLink } from './load-contact-links';
import styles from './contact-links.module.css';

export default function ContactLinks({ links }: { links: ContactLink[] }) {
  if (!links.length) return null;
  return (
    <ul className={styles.links} aria-label="Contact links">
      {links.map(({ label, address, icon }) => (
        <li key={address}>
          <a className="text-link" href={address}>
            <Icon name={icon} />
            {label}
          </a>
        </li>
      ))}
    </ul>
  );
}
