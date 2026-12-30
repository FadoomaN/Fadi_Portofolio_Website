import Icon from '@/app/components/icons';
import Prose from '@/app/components/prose';
import { tabId } from '@/app/components/tabs';
import type { Experience } from './load-experiences';
import { WIRED } from './use-board-layout';
import styles from './output-panel.module.css';

type Props = { mounted: Experience[]; chosen: Experience };

/** The details of the chosen experience. The others on the board keep their room, so that nothing jumps. */
export default function OutputPanel({ mounted, chosen }: Props) {
  return (
    <div className={styles.output}>
      <i className={styles.socket} data-wired={WIRED.output} aria-hidden="true" />
      <p className={styles.top} aria-hidden="true">
        <Icon name="pulse" />
        Output <b>Q</b>
        <i key={chosen.id} />
      </p>
      <div className={styles.panels}>
        {mounted.map((experience) => (
          <Details key={experience.id} experience={experience} isChosen={experience === chosen} />
        ))}
      </div>
    </div>
  );
}

function Details({ experience, isChosen }: { experience: Experience; isChosen: boolean }) {
  const { id, role, organization, period, isCurrent, details, summary, image } = experience;
  return (
    <div
      className={styles.details}
      id={id}
      role="tabpanel"
      tabIndex={isChosen ? 0 : -1}
      aria-labelledby={tabId(id)}
      data-shown={isChosen}
    >
      <p className={styles.period}>
        {period}
        {isCurrent && <span>Current</span>}
      </p>
      <h2>{role}</h2>
      <p className={styles.organization}>{organization}</p>
      {image && (
        <img
          src={image.src}
          alt={image.alt}
          loading="lazy"
          style={{ objectPosition: `${image.focalX}% ${image.focalY}%` }}
        />
      )}
      {summary && <Prose className={styles.summary} text={summary} />}
      <ul className={styles.facts}>
        {details.map((detail) => (
          <li key={detail}>{detail}</li>
        ))}
      </ul>
    </div>
  );
}
