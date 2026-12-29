export function buildTestDatabase(
  connectionString: string | undefined,
  options?: { until?: string },
): Promise<string[]>;
