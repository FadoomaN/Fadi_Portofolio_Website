import type { Client } from 'pg';

export function applyMigrations(client: Client, range?: { after?: string; until?: string }): Promise<string[]>;
export function buildTestDatabase(
  connectionString: string | undefined,
  options?: { until?: string },
): Promise<string[]>;
