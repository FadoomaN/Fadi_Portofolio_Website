export type DayViews = { day: string; views: number };
/** One bar: a day, or a week when there are too many days to tell apart. */
export type Bar = { from: string; to: string; views: number };

const MOST_BARS = 90;
const WEEK = 7;

const sum = (days: DayViews[]) => days.reduce((total, { views }) => total + views, 0);

const barOf = (days: DayViews[]): Bar => ({ from: days[0].day, to: days[days.length - 1].day, views: sum(days) });

/** The last week ends today, so a first week that is not whole is the oldest one. */
export function barsOf(days: DayViews[]): Bar[] {
  const size = days.length > MOST_BARS ? WEEK : 1;
  const bars: Bar[] = [];
  for (let end = days.length; end > 0; end -= size) {
    bars.unshift(barOf(days.slice(Math.max(0, end - size), end)));
  }
  return bars;
}

/** The nearest round number at or above the highest bar: 1, 2 or 5 with zeros, and at least 5. */
export function topOf(bars: Bar[]) {
  const highest = Math.max(5, ...bars.map(({ views }) => views));
  const zeros = 10 ** Math.floor(Math.log10(highest));
  return [1, 2, 5, 10].map((step) => step * zeros).find((round) => round >= highest)!;
}

/** Compares a period with the one before it, in words. */
export function comparisonOf(total: number, before: number, days: number) {
  const difference = total - before;
  const period = `the ${days} days before`;
  if (!before) return `There were no views in ${period}.`;
  if (!difference) return `As many as in ${period}.`;
  const amount = Math.abs(difference).toLocaleString('en-GB');
  return `${amount} ${difference > 0 ? 'more' : 'fewer'} than in ${period}.`;
}
