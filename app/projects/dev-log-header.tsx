type Props = {
  title: string;
  entryDate: string;
  version: string | null;
  tag: string | null;
  githubUrl: string | null;
  summary: string;
};

/** The top of a dev log page, as visitors see it and as the admin preview shows it. */
export default function DevLogHeader({ title, entryDate, version, tag, githubUrl, summary }: Props) {
  return (
    <>
      <small>{[entryDate, version, tag].filter(Boolean).join(' / ')}</small>
      <h1>{title}</h1>
      {githubUrl && (
        <a href={githubUrl} target="_blank" rel="noreferrer">
          GITHUB REFERENCE ↗
        </a>
      )}
      <p>{summary}</p>
    </>
  );
}
