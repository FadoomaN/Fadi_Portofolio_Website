/** The version to show beside a release's title, or null when the title already says it, such as "Version 1.2.0". */
export function versionBeside(title: string, version: string | null) {
  if (!version) return null;
  const words = title.split(/[\s:,()–—]+/).map(plainVersion);
  return words.includes(plainVersion(version)) ? null : version;
}

/** "v1.2.0" and "1.2.0." both mean 1.2.0. */
const plainVersion = (word: string) =>
  word
    .toLowerCase()
    .replace(/^v(?=\d)/, '')
    .replace(/\.$/, '');
