'use client';

import { useEffect, useState } from 'react';
import styles from './thread-index.module.css';

type Props = { threads: { slug: string; title: string; category: string }[] };

/** The threads along a line. The dot of the one on screen is filled. */
export default function ThreadIndex({ threads }: Props) {
  const [current, setCurrent] = useState(threads[0]?.slug);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (changes) => {
        const arrived = changes.find((change) => change.isIntersecting);
        if (arrived) setCurrent(arrived.target.id);
      },
      // A thread is the current one while it crosses the upper part of the window.
      { rootMargin: '-25% 0px -65% 0px' },
    );
    for (const { slug } of threads) {
      const preview = document.getElementById(slug);
      if (preview) observer.observe(preview);
    }
    return () => observer.disconnect();
  }, [threads]);

  return (
    <nav className={styles.index} aria-label="Threads">
      <ol>
        {threads.map(({ slug, title, category }) => (
          <li key={slug}>
            <a href={`#${slug}`} aria-current={slug === current ? 'true' : undefined}>
              {category && <small>{category}</small>}
              <span>{title}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
