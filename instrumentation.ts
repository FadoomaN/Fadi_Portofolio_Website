/** Next.js calls this once, when the application starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NODE_ENV !== 'production') return;
  const { keepDatabaseAwake } = await import('@/lib/server/keep-database-awake');
  const { sendWeeklySummaries } = await import('@/lib/server/weekly-summary');
  const { watchSignIns } = await import('@/lib/server/sign-ins');
  keepDatabaseAwake();
  watchSignIns();
  sendWeeklySummaries();
}
