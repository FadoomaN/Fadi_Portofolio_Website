import { REPOSITORY } from '../projects';

const FIFTEEN_MINUTES = 900;
const LONGEST_WAIT = 5_000;

export type Commit = { sha: string; message: string };

/** Asks GitHub about a repository. Returns null when it cannot answer. */
async function askGithub(repository: string, path: string) {
  const leavesRepository = /(^|\/)\.{1,2}(\/|$)/.test(path);
  if (!REPOSITORY.test(repository) || leavesRepository) return null;
  const token = process.env.GITHUB_TOKEN;
  try {
    const response = await fetch(`https://api.github.com/repos/${repository}/${path}`, {
      next: { revalidate: FIFTEEN_MINUTES },
      // A slow GitHub must not hold up the page.
      signal: AbortSignal.timeout(LONGEST_WAIT),
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

/** The newest commits, or null when GitHub does not answer. */
export async function loadCommits(repository: string): Promise<Commit[] | null> {
  const commits = await askGithub(repository, 'commits?per_page=5');
  if (!Array.isArray(commits)) return null;
  return commits.map((commit) => ({
    sha: String(commit.sha),
    message: String(commit.commit?.message ?? '').split('\n')[0],
  }));
}

/** The text of one file, or null when GitHub does not answer. */
export async function loadFile(repository: string, file: string, ref: string) {
  const path = file.split('/').map(encodeURIComponent).join('/');
  const result = await askGithub(repository, `contents/${path}?ref=${encodeURIComponent(ref)}`);
  return typeof result?.content === 'string' ? Buffer.from(result.content, 'base64').toString('utf8') : null;
}
