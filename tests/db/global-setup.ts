import { buildTestDatabase } from '../../scripts/db/build.mjs';

export default async function setup() {
  await buildTestDatabase(process.env.TEST_DATABASE_URL);
}
