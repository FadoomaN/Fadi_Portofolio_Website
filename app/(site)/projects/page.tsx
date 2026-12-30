import type { Metadata } from 'next';
import Icon from '@/app/components/icons';
import { loadFooterLinks } from '@/lib/footer-links';
import { loadProjectProgress } from '@/lib/project-entries';
import { loadProjects } from '@/lib/public-projects';
import { sharingMetadata } from '@/lib/sharing-metadata';
import { loadPageTexts } from '@/lib/site-settings';
import { OverviewGrid } from '@/app/components/overview-card';
import PageHeading from '@/app/components/page-heading';
import ProjectCard from './project-card';
import styles from './projects.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { projects: texts } = await loadPageTexts();
  return sharingMetadata({ title: 'Projects', within: [], description: texts.introduction, path: '/projects' });
}

export default async function ProjectsPage() {
  const [projects, { projects: texts }, links] = await Promise.all([
    loadProjects(),
    loadPageTexts(),
    loadFooterLinks(),
  ]);
  const github = links.find(({ icon }) => icon === 'github');
  const progress = await loadProjectProgress(projects.map((project) => project.id));
  return (
    <section className="page-section">
      <div className="page-width">
        <PageHeading label={texts.label} title={texts.heading}>
          {github && (
            <a className="text-link" href={github.url} target="_blank" rel="noreferrer">
              <Icon name="github" /> More on GitHub
            </a>
          )}
        </PageHeading>
        {texts.introduction && <p className={styles.introduction}>{texts.introduction}</p>}
        {projects.length ? (
          <OverviewGrid>
            {projects.map((project) => (
              <ProjectCard project={project} progress={progress.get(project.id)} key={project.id} />
            ))}
          </OverviewGrid>
        ) : (
          <p className={styles.empty}>No published projects yet.</p>
        )}
      </div>
    </section>
  );
}
