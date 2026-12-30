/** The address of the public site, for links that are read outside it. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const siteAddress = (path: string) => new URL(path, SITE_URL).href;
