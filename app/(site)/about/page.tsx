import type { Metadata } from 'next';
import { sharingMetadata } from '@/lib/sharing-metadata';
import { loadPageTexts } from '@/lib/site-settings';
import AboutView from './about-view';
import { loadAbout } from './load-about';

export const generateMetadata = (): Promise<Metadata> =>
  sharingMetadata({
    title: 'About',
    within: [],
    description: 'About Fadi Al Hazim and his engineering mindset.',
    path: '/about',
  });

export default async function AboutPage() {
  const [{ about: texts }, { introduction, sections }] = await Promise.all([loadPageTexts(), loadAbout()]);
  return <AboutView texts={texts} introduction={introduction} sections={sections} />;
}
