import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AdminRequestError } from '@/app/admin/admin-request';
import type { Snapshot } from '@/app/admin/content/content-api';
import { DraftSaver, type SaveState } from '@/app/admin/content/draft-saver';

const text = (title: string): Snapshot => ({
  title,
  slug: '',
  summary: '',
  cover: null,
  body: { type: 'doc', content: [] },
  fields: {},
});

function setup() {
  const write = vi.fn(async (_snapshot: Snapshot, baseVersion: number) => ({ version: baseVersion + 1 }));
  const backup = { read: vi.fn(() => null), keep: vi.fn(), clear: vi.fn() };
  const states: SaveState[] = [];
  const saver = new DraftSaver({ version: 1, write, backup, onState: (state) => states.push(state) });
  return { write, backup, states, saver, last: () => states.at(-1) };
}
/** A request that the test answers itself. */
function pending() {
  let answer!: (value: { version: number }) => void;
  let fail!: (reason: unknown) => void;
  const request = new Promise<{ version: number }>((resolve, reject) => {
    answer = resolve;
    fail = reject;
  });
  return { request, answer, fail };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

test('saves the newest text once, after a pause', async () => {
  const { saver, write, backup, last } = setup();
  saver.edit(text('A'));
  await vi.advanceTimersByTimeAsync(500);
  saver.edit(text('AB'));
  expect(backup.keep).toHaveBeenLastCalledWith({ snapshot: text('AB'), baseVersion: 1 });
  await vi.advanceTimersByTimeAsync(1_000);
  expect(write.mock.calls.map(([snapshot, version]) => [snapshot.title, version])).toEqual([['AB', 1]]);
  expect(last()).toEqual({ status: 'saved' });
  expect(backup.clear).toHaveBeenCalled();
});

test('saves during long typing without a pause', async () => {
  const { saver, write } = setup();
  for (let index = 0; index < 20; index += 1) {
    saver.edit(text(`Text ${index}`));
    await vi.advanceTimersByTimeAsync(500);
  }
  expect(write).toHaveBeenCalled();
});

test('text typed during a request is saved after it, on the new version', async () => {
  const { saver, write, last } = setup();
  const first = pending();
  write.mockImplementationOnce(() => first.request);
  saver.edit(text('A'));
  await vi.advanceTimersByTimeAsync(1_000);
  saver.edit(text('AB'));
  await vi.advanceTimersByTimeAsync(5_000);
  expect(write).toHaveBeenCalledTimes(1);
  first.answer({ version: 2 });
  await vi.advanceTimersByTimeAsync(1_000);
  expect(write).toHaveBeenLastCalledWith(text('AB'), 2, false);
  expect(last()).toEqual({ status: 'saved' });
});

test('a lost connection is retried, and says that nothing is saved until then', async () => {
  const { saver, write, backup, last } = setup();
  write.mockRejectedValueOnce(new AdminRequestError('Connection unavailable.'));
  saver.edit(text('A'));
  await vi.advanceTimersByTimeAsync(1_000);
  expect(last()).toMatchObject({ status: 'failed', message: 'Connection unavailable.' });
  expect(backup.clear).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(3_000);
  expect(last()).toEqual({ status: 'saved' });
});

test('refused text is not sent again until it changes', async () => {
  const { saver, write, last } = setup();
  write.mockRejectedValueOnce(new AdminRequestError('Too long.', { status: 400, field: 'title' }));
  saver.edit(text('A'));
  await vi.advanceTimersByTimeAsync(120_000);
  expect(write).toHaveBeenCalledTimes(1);
  expect(last()).toEqual({ status: 'failed', message: 'Too long.', field: 'title' });
});

test('a newer version on the server stops saving until one is chosen', async () => {
  const { saver, write, last } = setup();
  const current = { version: 5, snapshot: text('Other') };
  write.mockRejectedValueOnce(new AdminRequestError('Changed.', { status: 409, code: 'conflict', current }));
  saver.edit(text('Mine'));
  await vi.advanceTimersByTimeAsync(1_000);
  expect(last()).toEqual({ status: 'conflict', current });
  saver.edit(text('Mine, longer'));
  await vi.advanceTimersByTimeAsync(60_000);
  expect(write).toHaveBeenCalledTimes(1);
  await expect(saver.run(vi.fn())).rejects.toThrow();
  expect(await saver.overwrite(text('Mine, longer'), 5)).toBe(true);
  expect(write).toHaveBeenLastCalledWith(text('Mine, longer'), 5, false);
});

test('a conflict with the same text means that an earlier answer got lost', async () => {
  const { saver, write, last } = setup();
  const current = {
    version: 2,
    snapshot: { ...text('Mine'), body: { type: 'doc', content: [{ type: 'paragraph' }] }, fields: { tag: null } },
  };
  write.mockRejectedValueOnce(new AdminRequestError('Changed.', { status: 409, code: 'conflict', current }));
  saver.edit({ ...text('Mine'), body: { type: 'doc', content: [{ type: 'paragraph', attrs: { textAlign: null } }] } });
  await vi.advanceTimersByTimeAsync(1_000);
  expect(last()).toEqual({ status: 'saved' });
  expect(saver.version).toBe(2);
});

test('publishing waits for the text, and text typed meanwhile is saved on top of it', async () => {
  const { saver, write } = setup();
  const publication = pending();
  const publish = vi.fn(() => publication.request);
  saver.edit(text('A'));
  const published = saver.run(publish);
  await vi.advanceTimersByTimeAsync(0);
  expect(write).toHaveBeenCalledTimes(1);
  expect(publish).toHaveBeenCalledWith(2);

  saver.edit(text('AB'));
  await vi.advanceTimersByTimeAsync(5_000);
  expect(write).toHaveBeenCalledTimes(1);
  publication.answer({ version: 3 });
  await published;
  await vi.advanceTimersByTimeAsync(5_000);
  expect(write).toHaveBeenLastCalledWith(text('AB'), 3, false);
});

test('text typed while the text before it is saved is published as well', async () => {
  const { saver, write } = setup();
  const first = pending();
  write.mockImplementationOnce(() => first.request);
  const publish = vi.fn(async (baseVersion: number) => ({ version: baseVersion + 1 }));
  saver.edit(text('A'));
  const published = saver.run(publish);
  saver.edit(text('AB'));
  first.answer({ version: 2 });
  await published;
  expect(write).toHaveBeenLastCalledWith(text('AB'), 2, false);
  expect(publish).toHaveBeenCalledWith(3);
});

test('nothing is published when the text could not be saved', async () => {
  const { saver, write } = setup();
  const publish = vi.fn();
  write.mockRejectedValue(new AdminRequestError('Connection unavailable.'));
  saver.edit(text('A'));
  await expect(saver.run(publish)).rejects.toThrow('Connection unavailable.');
  expect(publish).not.toHaveBeenCalled();
});

test('closing the editor sends the last text', async () => {
  const { saver, write } = setup();
  saver.edit(text('A'));
  await saver.close();
  expect(write).toHaveBeenCalledWith(text('A'), 1, true);
});

test('text typed while an earlier save is on its way is saved without another key press', async () => {
  const { saver, write, last } = setup();
  const first = pending();
  write.mockReturnValueOnce(first.request);
  saver.edit(text('A'));
  await vi.advanceTimersByTimeAsync(1_100);
  saver.edit(text('AB'));
  first.answer({ version: 2 });
  await vi.advanceTimersByTimeAsync(3_000);
  expect(write.mock.calls.map(([snapshot, version]) => [snapshot.title, version])).toEqual([
    ['A', 1],
    ['AB', 2],
  ]);
  expect(last()).toEqual({ status: 'saved' });
});
