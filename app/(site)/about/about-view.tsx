'use client';

import PageHeading from '@/app/components/page-heading';
import Prose from '@/app/components/prose';
import Tabs, { tabId } from '@/app/components/tabs';
import type { PageTexts } from '@/lib/page-texts';
import type { AboutSection } from './load-about';
import Portraits from './portraits';
import useAddressHash from './use-address-hash';
import styles from './about.module.css';

type Props = { texts: PageTexts['about']; introduction: string; sections: AboutSection[] };

/** One photo and one text at a time. The tabs choose which. */
export default function AboutView({ texts, introduction, sections }: Props) {
  const [hash, changeHash] = useAddressHash();
  const selected = sections.find(({ id }) => id === hash) ?? sections[0];
  const tabs = sections.map(({ id, heading }) => ({ id, label: heading }));

  return (
    <div className={`page-width page-section ${styles.about}`}>
      {selected && <Portraits sections={sections} selected={selected} />}
      <div className={styles.words}>
        <PageHeading label={texts.label} title={texts.heading} />
        {introduction && <Prose className={styles.introduction} text={introduction} />}
        {selected && <Tabs name="About me" tabs={tabs} selectedId={selected.id} onSelect={changeHash} />}
        {sections.map((section) => (
          <div
            key={section.id}
            className={styles.panel}
            id={section.id}
            role="tabpanel"
            tabIndex={0}
            aria-labelledby={tabId(section.id)}
            hidden={section !== selected}
          >
            <p className="label">{section.label}</p>
            <Prose text={section.body} />
            {section.meta && <p className={styles.meta}>{section.meta}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
