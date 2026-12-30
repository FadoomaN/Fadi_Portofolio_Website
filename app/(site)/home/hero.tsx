import Link from 'next/link';
import AccentStop from '@/app/components/accent-stop';
import Icon from '@/app/components/icons';
import type { Image } from '@/lib/server/image-input';
import type { Profile } from './load-home';
import LocalClock from './local-clock';
import Portrait from './portrait';
import ProcessorScene from './processor-scene';
import styles from './hero.module.css';

type Props = {
  profile: Profile;
  image: Image | null;
  introduction: string;
  place: string;
  hasMoreBelow: boolean;
};

export default function Hero({ profile, image, introduction, place, hasMoreBelow }: Props) {
  return (
    <section className={`always-dark ${styles.hero}`} aria-labelledby="hero-name">
      <ProcessorScene isBesidePortrait={image !== null} />
      {image && <Portrait {...image} />}
      <div className={`page-width ${styles.content} ${image ? styles.withPortrait : ''}`}>
        <div className={styles.words}>
          <p className={`label ${styles.greeting}`}>
            <Icon name="terminal" />
            {profile.kicker}
          </p>
          <h1 className={styles.name} id="hero-name">
            <AccentStop text={`${profile.firstName} ${profile.lastName}`} />
          </h1>
          <p className={styles.role}>
            {profile.role}
            <span className={styles.caret} aria-hidden="true" />
          </p>
          <p className={styles.introduction}>{introduction}</p>
          <div className={styles.actions}>
            <Link className="button button-primary" href="/projects">
              <Icon name="grid" />
              View projects
            </Link>
            <Link className="button button-outline" href="/contact">
              <Icon name="mail" />
              Get in touch
            </Link>
          </div>
        </div>
        <div className={styles.base}>
          {hasMoreBelow && (
            <a className={styles.scroll} href="#explore">
              <i aria-hidden="true" />
              Scroll to explore
            </a>
          )}
          <div className={styles.place}>
            <Icon name="pin" />
            {place}
            <span className={styles.divider} aria-hidden="true" />
            <LocalClock />
            <svg className={styles.wave} viewBox="0 0 76 24" fill="none" stroke="currentColor" aria-hidden="true">
              <path d="M0 12h16l4-3 4 6 5-12 5 18 5-14 4 9 4-6 4 2h25" strokeWidth="1.35" />
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}
