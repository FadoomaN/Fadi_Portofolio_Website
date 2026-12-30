/** The site's own words. The owner can replace each of them in the admin. */
export const SITE_TEXTS = {
  home: {
    introduction: 'Engineering across software and hardware. Projects, experiments and lessons from the work.',
    place: 'Sweden',
    fitnessName: 'Fitness',
    fitness: 'I train Combat Japanese JuJutsu and Combat MMA at Malmö Budokwai.',
    healthName: 'Health',
    health: 'Mini Pocket Coach is about fitness guidance that adapts to real life.',
    nutritionName: 'Nutrition',
    nutrition: 'Flexible nutrition is one part of Mini Pocket Coach, next to training and weekly progress.',
    businessName: 'Business',
    business: 'I want to make personal fitness guidance more accessible and affordable.',
    softwareName: 'Software',
    software: 'I learned languages like C++, C, Java, C# and Assembly at Malmö University.',
    gamingName: 'Gaming',
    gaming: 'Gaming is one of my interests, next to engineering and martial arts.',
    updatesHeading: 'News & updates',
    updatesIntroduction: 'Notes from the platform, the workshop and the work in progress.',
  },
  news: {
    label: 'News',
    heading: 'News & updates',
    introduction: 'Every note, newest first.',
  },
  newsletter: {
    heading: 'News by email',
    introduction: 'What is new on this site, sent to your inbox.',
  },
  journey: {
    label: 'Journey',
    heading: 'How I got here',
    introduction:
      'Long-running personal threads for interests, experiments and experiences that continue to develop over time.',
  },
  projects: {
    label: 'Projects',
    heading: 'Selected work',
    introduction: 'Selected systems, experiments and technical journals.',
  },
  experiences: {
    label: 'Experience',
    heading: 'Career circuit',
    introduction: '',
  },
  about: {
    label: 'About me',
    heading: 'Behind the code',
  },
  contact: {
    label: 'Contact',
    heading: 'Let’s talk',
    introduction:
      'Have a project, technical question, or professional opportunity in mind? Send a message and I will get back to you.',
    formHeading: 'Send a message',
    sent: 'Your message was sent. Thank you — I will reply as soon as possible.',
  },
  footer: {
    tagline: 'Computer Engineer / Creative Developer',
    closing: 'Built with care.',
  },
};

export type PageTexts = typeof SITE_TEXTS;

/** Every other text is a heading or a few words. */
const LONG_TEXTS = [
  'introduction',
  'sent',
  'updatesIntroduction',
  'fitness',
  'health',
  'nutrition',
  'business',
  'software',
  'gaming',
];

export const isLongText = (name: string) => LONG_TEXTS.includes(name);

/** The names of the interests stand on a small board. */
const isInterestName = (name: string) => name.endsWith('Name');

/** The most characters that a text may have. */
export function longestText(name: string) {
  if (isLongText(name)) return 500;
  return isInterestName(name) ? 16 : 80;
}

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
