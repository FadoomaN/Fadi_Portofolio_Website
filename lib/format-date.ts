const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayAndYear = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const monthAndYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** `2026-12-28` becomes `28 Dec`. */
export const formatDay = (date: string) => day.format(new Date(date));

/** `2026-12-28` becomes `28 Dec 2026`. */
export const formatDate = (date: string) => dayAndYear.format(new Date(date));

/** `2026-12-28` becomes `Dec 2026`. */
export const formatMonth = (date: string) => monthAndYear.format(new Date(date));

/** `2026-12-28` becomes `2026`. */
export const yearOf = (date: string) => String(new Date(date).getUTCFullYear());
