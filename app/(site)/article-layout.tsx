import type { ReactNode } from 'react';
import styles from './article-layout.module.css';

type Props = { children: ReactNode; aside?: ReactNode };

/** A readable column of text, with links to its neighbours beside it, or below it on a small screen. */
export default function ArticleLayout({ children, aside }: Props) {
  return (
    <div className={styles.layout}>
      <article className={styles.article}>{children}</article>
      {aside && <aside className={styles.aside}>{aside}</aside>}
    </div>
  );
}
