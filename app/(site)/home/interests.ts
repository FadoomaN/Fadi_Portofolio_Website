import type { IconName } from '@/app/components/icons';
import type { PageTexts } from '@/lib/page-texts';

type InterestName = 'fitness' | 'health' | 'nutrition' | 'business' | 'software' | 'gaming';

export type Interest = {
  name: InterestName & keyof PageTexts['home'];
  label: string;
  icon: IconName;
  /** Where it stands on the board, in percent. */
  x: number;
  y: number;
  /** The copper from the interest to the processor, on a board of 800 by 272. */
  wire: string;
  link: { label: string; href: string };
};

/** What each one says is written by the owner, under "Page texts" in the admin. */
export const INTERESTS: Interest[] = [
  {
    name: 'fitness',
    label: 'Fitness',
    icon: 'dumbbell',
    x: 21,
    y: 15,
    wire: 'M168 41H255l5 -7 8 14 8 -14 8 14 5 -7H299L352 94V116H377',
    link: { label: 'Martial arts', href: '/about#martial-arts' },
  },
  {
    name: 'health',
    label: 'Health',
    icon: 'heartbeat',
    x: 7,
    y: 50,
    wire: 'M56 136H105L129 112H171L195 136H237V124V148V136H247V124V148V136H379',
    link: { label: 'See projects', href: '/projects' },
  },
  {
    name: 'nutrition',
    label: 'Nutrition',
    icon: 'food',
    x: 21,
    y: 85,
    wire: 'M168 231H265q6 -18 12 0q6 -18 12 0q6 -18 12 0H304L352 183V155H377',
    link: { label: 'See projects', href: '/projects' },
  },
  {
    name: 'business',
    label: 'Business',
    icon: 'briefcase',
    x: 79,
    y: 15,
    wire: 'M632 41H549V29V53V41H539V29V53V41H501L448 94V116H423',
    link: { label: 'See projects', href: '/projects' },
  },
  {
    name: 'software',
    label: 'Software',
    icon: 'code',
    x: 93,
    y: 50,
    wire: 'M744 136H692L668 112H632L608 136H573l-5 -7 -8 14 -8 -14 -8 14 -5 -7H421',
    link: { label: 'My background', href: '/about' },
  },
  {
    name: 'gaming',
    label: 'Gaming',
    icon: 'gamepad',
    x: 79,
    y: 85,
    wire: 'M632 231H561q-6 -18 -12 0q-6 -18 -12 0q-6 -18 -12 0H496L448 183V155H423',
    link: { label: 'About me', href: '/about' },
  },
];
