/** A stored moment as a date field writes it, in the time of this device. */
export function toLocalField(moment: string | null) {
  if (!moment) return '';
  const date = new Date(moment);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export const fromLocalField = (typed: string) => (typed ? new Date(typed).toISOString() : null);
