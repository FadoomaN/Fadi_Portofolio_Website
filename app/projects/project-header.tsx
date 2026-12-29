type Cover = { src: string; alt: string; focalX: number; focalY: number };
type Props = {
  title: string;
  domain: string;
  status: string;
  version: string | null;
  startedOn: string | null;
  updatedAt: string;
  tags: string[];
  progress: number | null;
  repository: string | null;
  cover: Cover | null;
};

const formatMonth = (value: string) =>
  new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' }).format(new Date(value));

/** The top of a project page, as visitors see it and as the admin preview shows it. */
export default function ProjectHeader({
  title,
  domain,
  status,
  version,
  startedOn,
  updatedAt,
  tags,
  progress,
  repository,
  cover,
}: Props) {
  const facts: Array<[string, string]> = [
    ['STATUS', status.toUpperCase()],
    ['VERSION', version || '—'],
    ['DOMAIN', domain || '—'],
    ['STARTED', startedOn || '—'],
    ['UPDATED', formatMonth(updatedAt)],
    ['STACK', tags.join(' / ') || '—'],
  ];
  if (progress !== null) facts.push(['PROGRESS', `${progress}%`]);
  return (
    <>
      <header className="project-header">
        <p>PROJECT / {domain || 'OTHER'}</p>
        <h1>{title}</h1>
        <dl>
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          {repository && (
            <div>
              <dt>REPOSITORY</dt>
              <dd>
                <a href={`https://github.com/${repository}`} target="_blank" rel="noreferrer">
                  GitHub ↗
                </a>
              </dd>
            </div>
          )}
        </dl>
      </header>
      {cover && (
        <figure className="project-cover">
          <img src={cover.src} alt={cover.alt} style={{ objectPosition: `${cover.focalX}% ${cover.focalY}%` }} />
        </figure>
      )}
    </>
  );
}
