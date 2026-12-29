/** The site's own words. The owner can replace each of them in the admin. */
export const SITE_TEXTS = {
  journey: {
    label: '03 / Journey',
    heading: 'JOURNEY',
    introduction:
      'Long-running personal threads for interests, experiments and experiences that continue to develop over time.',
  },
  projects: {
    label: '04 / ENGINEERING WORK',
    heading: 'PROJECTS',
    introduction: 'Selected systems, experiments and technical journals.',
  },
  experiences: {
    label: '04 / Career timeline',
    heading: 'EXPERIENCES',
  },
  about: {
    label: '02 / Personal profile',
    heading: 'ABOUT ME',
  },
  contact: {
    label: '06 / Open channel',
    heading: 'CONTACT',
    introduction:
      'Have a project, technical question, or professional opportunity in mind? Send a message and I will get back to you.',
    sent: 'Your message was sent. Thank you — I will reply as soon as possible.',
  },
  footer: {
    tagline: 'Computer Engineer / Creative Developer',
    closing: 'Built with care.',
  },
};

export type PageTexts = typeof SITE_TEXTS;
type Texts = Record<string, Record<string, string>>;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Goes through every text of the site and collects what `choose` returns for it, in the same shape. */
export function mapPageTexts(choose: (page: string, name: string, own: string) => string): PageTexts {
  const texts: Texts = {};
  for (const [page, own] of Object.entries(SITE_TEXTS)) {
    texts[page] = {};
    for (const [name, text] of Object.entries(own)) texts[page][name] = choose(page, name, text);
  }
  return texts as PageTexts;
}

/** What the owner wrote. Empty where the site keeps its own words, also for a text that was added later. */
export function writtenTexts(stored: unknown): PageTexts {
  return mapPageTexts((page, name) => {
    const texts = isObject(stored) ? stored[page] : undefined;
    const text = isObject(texts) ? texts[name] : undefined;
    return typeof text === 'string' ? text : '';
  });
}

/** What visitors read: the owner's words, and the site's own where there are none. */
export function shownTexts(stored: unknown): PageTexts {
  const written: Texts = writtenTexts(stored);
  return mapPageTexts((page, name, own) => written[page][name] || own);
}
