import type { Metadata } from 'next';
import Link from 'next/link';
import PageHeading from '@/app/components/page-heading';
import { sharingMetadata } from '@/lib/sharing-metadata';
import ForgetButton from './forget-button';
import styles from './privacy.module.css';

const INTRODUCTION =
  'You can read everything here without a single cookie. Something is stored only when you use a function that needs it.';

export const generateMetadata = (): Promise<Metadata> =>
  sharingMetadata({ title: 'Privacy and cookies', within: [], description: INTRODUCTION, path: '/privacy' });

type Item = { when: string; what: string };

const IN_YOUR_BROWSER: Item[] = [
  {
    when: 'You like, dislike, comment or answer a poll',
    what: 'A cookie with a random code, for one year. It lets you change your reaction, and counts each answer once.',
  },
  {
    when: 'You send a message',
    what: 'A cookie with a random code, for one year. It stops one browser from sending a flood of messages.',
  },
  { when: 'You switch between dark and light', what: 'Your choice.' },
  {
    when: 'You ask a project to mark what is new',
    what: 'When you last opened each project. It is never sent to this site, and pressing the button again deletes it.',
  },
  { when: 'You play one of the hidden games', what: 'Your best score.' },
];

const ON_THE_SITE: Item[] = [
  { when: 'You open a page', what: 'The page gets one more view, without anything about who opened it.' },
  {
    when: 'You open a page or send something',
    what: 'A scrambled code made from your network address, to stop abuse. It is normally deleted within about a day.',
  },
  { when: 'You like or dislike', what: 'Your reaction, with a scrambled form of the code in your cookie.' },
  {
    when: 'You pass the check for people',
    what: 'That this browser passed it, for a day, with the same scrambled code. Then you are not asked at every like.',
  },
  { when: 'You comment', what: 'Your name and your comment, which everyone can read, with the same scrambled code.' },
  {
    when: 'You answer a poll or a question',
    what: 'Your answer, with the same scrambled code. A written answer, and your name if you give one, can be shown to everyone once Fadi has read it.',
  },
  {
    when: 'You send a message',
    what: 'Your name, your email address and the message. They go to Fadi. The code in your cookie is kept too, to count how many you send.',
  },
  {
    when: 'You subscribe to the newsletter',
    what: 'Your email address. It is deleted when you leave, or after a week if you never confirm it.',
  },
];

export default function PrivacyPage() {
  return (
    <section className="page-width page-section">
      <PageHeading label="Privacy" title="Privacy and cookies" />
      <p className={styles.introduction}>{INTRODUCTION} There are no ads, and nobody follows you to other sites.</p>
      <Items title="Stored in your browser" items={IN_YOUR_BROWSER} />
      <div className={styles.forget}>
        <ForgetButton />
        <p>Reactions you have given stay, but this browser can no longer change them.</p>
      </div>
      <Items title="Stored by this site" items={ON_THE_SITE} />
      <h2 className={styles.heading}>Who helps</h2>
      <ul className={styles.helpers}>
        <li>Supabase holds the database and the pictures, so your browser fetches pictures from there.</li>
        <li>Resend delivers the mail.</li>
        <li>
          Cloudflare checks that a person, and not a program, sends something. It is contacted when you start to write
          in a form, like or dislike, and looks at your browser and network address. Read{' '}
          <a href="https://www.cloudflare.com/turnstile-privacy-policy/" target="_blank" rel="noreferrer">
            what Cloudflare says about it
          </a>
          .
        </li>
        <li>The web server can keep a log of requests, with the address they came from, as most web servers do.</li>
      </ul>
      <h2 className={styles.heading}>Your information</h2>
      <p className={styles.closing}>
        Do you want to know what is stored about you, or have it deleted? <Link href="/contact">Send a message</Link>.
      </p>
    </section>
  );
}

function Items({ title, items }: { title: string; items: Item[] }) {
  return (
    <>
      <h2 className={styles.heading}>{title}</h2>
      <dl className={styles.items}>
        {items.map(({ when, what }) => (
          <div key={when}>
            <dt>{when}</dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
