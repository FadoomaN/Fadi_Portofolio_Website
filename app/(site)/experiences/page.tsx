import type { Metadata } from 'next';
import PageHeading from '@/app/components/page-heading';
import { loadPageTexts } from '@/lib/site-settings';
import CareerCircuit from './career-circuit';
import { loadExperiences } from './load-experiences';

export const metadata: Metadata = {
  title: 'Experience — Fadi Al Hazim',
  description: 'The engineering experience and working history of Fadi Al Hazim.',
};

export default async function ExperiencesPage() {
  const [{ experiences: texts }, experiences] = await Promise.all([loadPageTexts(), loadExperiences()]);
  return (
    <section className="page-width page-section">
      {experiences.length ? (
        <CareerCircuit texts={texts} experiences={experiences} />
      ) : (
        <>
          <PageHeading label={texts.label} title={texts.heading} />
          <p>No published experiences yet.</p>
        </>
      )}
    </section>
  );
}
