import type { Metadata } from 'next';
import PageHeading from '@/app/components/page-heading';
import { sharingMetadata } from '@/lib/sharing-metadata';
import { loadPageTexts } from '@/lib/site-settings';
import CareerCircuit from './career-circuit';
import { loadExperiences } from './load-experiences';

export async function generateMetadata(): Promise<Metadata> {
  const { experiences: texts } = await loadPageTexts();
  return sharingMetadata({
    title: 'Experience',
    within: [],
    description: texts.introduction || 'The engineering experience and working history of Fadi Al Hazim.',
    path: '/experiences',
  });
}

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
