import type { ReactNode } from 'react';
import Breadcrumb from './breadcrumb';
import styles from './inner-page.module.css';

type Props = { trail: { title: string; path: string }[]; current: string; children: ReactNode };

/** A page inside a part of the site. It starts higher up than an overview, with the way back on top. */
export default function InnerPage({ trail, current, children }: Props) {
  return (
    <section className={`page-section ${styles.page}`}>
      <div className="page-width">
        <Breadcrumb trail={trail} current={current} />
        {children}
      </div>
    </section>
  );
}
