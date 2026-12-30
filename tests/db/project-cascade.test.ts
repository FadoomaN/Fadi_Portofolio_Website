import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { connect } from './support';

let client: pg.Client;
beforeAll(async () => {
  client = await connect();
});
afterAll(() => client.end());
beforeEach(() => client.query('begin'));
afterEach(() => client.query('rollback'));

async function createProject(slug: string) {
  const { rows } = await client.query(
    "insert into threads (title, slug, destination, status) values ($1, $1, 'projects', 'draft') returning id",
    [slug],
  );
  const id: string = rows[0].id;
  await client.query("insert into project_blocks (project_id, type) values ($1, 'text')", [id]);
  const log = await client.query(
    "insert into project_dev_logs (project_id, title, slug) values ($1, 'Log', 'log') returning id",
    [id],
  );
  await client.query("insert into project_devlog_blocks (devlog_id, type, sort_order) values ($1, 'text', 0)", [
    log.rows[0].id,
  ]);
  return id;
}

test('deleting a project removes its own content and nothing else', async () => {
  const deleted = await createProject('deleted-project');
  const kept = await createProject('kept-project');
  await client.query('delete from threads where id = $1', [deleted]);

  const { rows } = await client.query(
    `
    select p.id, (select count(*)::int from project_blocks where project_id = p.id) as blocks,
      (select count(*)::int from project_dev_logs l join project_devlog_blocks b on b.devlog_id = l.id where l.project_id = p.id) as log_blocks
    from threads p where p.id = any($1)`,
    [[deleted, kept]],
  );
  expect(rows).toEqual([{ id: kept, blocks: 1, log_blocks: 1 }]);
  const orphans = await client.query('select 1 from project_blocks where project_id = $1', [deleted]);
  expect(orphans.rowCount).toBe(0);
});
