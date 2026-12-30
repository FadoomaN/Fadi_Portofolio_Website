import type { Metadata } from 'next';
import { loadPageTexts } from '@/lib/site-settings';
import AboutView from './about-view';
import { loadAbout } from './load-about';

export const metadata: Metadata = {
  title: 'About — Fadi Al Hazim',
  description: 'About Fadi Al Hazim and his engineering mindset.',
};

export default async function AboutPage() {
  const [{ about: texts }, { introduction, sections }] = await Promise.all([loadPageTexts(), loadAbout()]);
  return <AboutView texts={texts} introduction={introduction} sections={sections} />;
}
