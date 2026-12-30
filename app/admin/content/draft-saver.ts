import { AdminRequestError, errorMessage } from '../admin-request';
import type { Snapshot } from './content-api';
import type { BackupStore } from './draft-backup';

export type SaveState =
  | { status: 'saved' | 'unsaved' | 'saving' }
  | { status: 'failed'; message: string; field?: string }
  | { status: 'conflict'; current: { version: number; snapshot: Snapshot } };

type Options = {
  version: number;
  write: (snapshot: Snapshot, baseVersion: number, keepalive: boolean) => Promise<{ version: number }>;
  backup: BackupStore;
  onState: (state: SaveState) => void;
  /** The text is based on an outdated version. Nothing is saved until `overwrite` or `moveTo`. */
  isStopped?: boolean;
};

const PAUSE = 1_000;
const LONGEST_WAIT = 8_000;
const RETRIES = [3_000, 10_000, 30_000, 60_000];

/** Empty values and key order don't matter: the server fills in and leaves out such values. */
function canonical(value: unknown, clean: (text: string) => string): unknown {
  if (Array.isArray(value)) return value.map((entry) => canonical(entry, clean));
  if (typeof value === 'string') return clean(value);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .map(([key, entry]) => [key, canonical(entry, clean)] as const)
      .filter(([, entry]) => !isEmpty(entry))
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}
const isEmpty = (value: unknown) =>
  (!value && value !== 0) || (typeof value === 'object' && !Object.keys(value!).length);
const trimmed = (text: string) => text.trim();
const asTyped = (text: string) => text;
export const sameSnapshot = (a: Snapshot, b: Snapshot) =>
  JSON.stringify(canonical(a, trimmed)) === JSON.stringify(canonical(b, trimmed));
/** Also tells texts apart that differ by a space, so that such a correction can be saved. */
export const sameText = (a: unknown, b: unknown) =>
  JSON.stringify(canonical(a, asTyped)) === JSON.stringify(canonical(b, asTyped));

const conflictIn = (reason: unknown) =>
  reason instanceof AdminRequestError && reason.code === 'conflict'
    ? (reason.current as { version: number; snapshot: Snapshot } | undefined)
    : undefined;

/**
 * Saves the newest text shortly after the owner pauses. One request runs at a time, a failed one is
 * repeated, and a newer version on the server stops saving until the owner has chosen.
 */
export class DraftSaver {
  version: number;
  private state: SaveState = { status: 'saved' };
  private unsaved: Snapshot | null = null;
  private unsavedSince = 0;
  private running: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  /** After a conflict, until the owner has chosen a version. */
  private isStopped: boolean;

  constructor(private readonly options: Options) {
    this.version = options.version;
    this.isStopped = options.isStopped ?? false;
  }

  edit(snapshot: Snapshot) {
    if (!this.unsaved) this.unsavedSince = Date.now();
    this.unsaved = snapshot;
    this.options.backup.keep({ snapshot, baseVersion: this.version });
    if (this.isStopped) return;
    if (this.state.status !== 'saving') this.setState({ status: 'unsaved' });
    this.schedule(Math.min(PAUSE, Math.max(0, this.unsavedSince + LONGEST_WAIT - Date.now())));
  }

  /** Saves now. The result says whether everything is on the server. */
  async flush({ keepalive = false } = {}) {
    clearTimeout(this.timer);
    while (this.running) await this.running;
    // Text typed during that request still has to be sent.
    // What is typed while this is sent has a timer of its own, which stays.
    if (this.unsaved && !this.isStopped) await this.send(keepalive);
    if (this.unsaved && this.state.status === 'failed') this.scheduleRetry();
    return !this.unsaved;
  }

  /** Saves until nothing is waiting, also what is typed meanwhile. Returns false when a save fails or a version must be chosen. */
  async saveAll() {
    while (!(await this.flush())) if (this.isStopped || this.state.status === 'failed') return false;
    return !this.isStopped;
  }

  /** Runs another write on the item, such as publishing, once everything is saved. Later text waits for it. */
  async run<Answer extends { version: number }>(write: (baseVersion: number) => Promise<Answer>) {
    if (!(await this.saveAll()))
      throw new Error(this.state.status === 'failed' ? this.state.message : 'Choose a version first.');
    const work = write(this.version)
      .then((answer) => {
        this.version = answer.version;
        if (this.unsaved) this.options.backup.keep({ snapshot: this.unsaved, baseVersion: answer.version });
        return answer;
      })
      .catch((reason) => {
        const current = conflictIn(reason);
        if (current) this.stop(current);
        throw reason;
      });
    this.running = work
      .then(
        () => {},
        () => {},
      )
      .finally(() => {
        this.running = null;
      });
    const answer = await work;
    await this.running;
    return answer;
  }

  /** Forgets text that is not saved, and continues from this version. */
  moveTo(version: number) {
    this.version = version;
    this.isStopped = false;
    this.unsaved = null;
    this.failures = 0;
    clearTimeout(this.timer);
    this.options.backup.clear();
    this.setState({ status: 'saved' });
  }

  /** After a conflict: saves this text on top of the version that is on the server. */
  async overwrite(snapshot: Snapshot, currentVersion: number) {
    this.version = currentVersion;
    this.isStopped = false;
    this.unsaved = snapshot;
    this.setState({ status: 'unsaved' });
    return this.saveAll();
  }

  /** Stops the timers. Text that is still unsaved is sent one last time. */
  async close() {
    clearTimeout(this.timer);
    while (this.running) await this.running;
    if (this.unsaved && !this.isStopped) await this.send(true);
    clearTimeout(this.timer);
  }

  private stop(current: { version: number; snapshot: Snapshot }) {
    this.isStopped = true;
    this.setState({ status: 'conflict', current });
  }

  private setState(state: SaveState) {
    this.state = state;
    this.options.onState(state);
  }

  private schedule(delay: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), delay);
  }

  private scheduleRetry() {
    // The server refused the text itself, or needs a sign-in. The same request would fail again.
    if (this.state.status === 'failed' && this.failures === 0) return;
    this.schedule(RETRIES[Math.min(this.failures, RETRIES.length) - 1]);
  }

  private send(keepalive: boolean) {
    this.running = this.write(keepalive).finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async write(keepalive: boolean) {
    const sent = this.unsaved;
    if (!sent) return;
    this.setState({ status: 'saving' });
    try {
      const { version } = await this.options.write(sent, this.version, keepalive);
      this.accept(sent, version);
    } catch (reason) {
      const failure = reason instanceof AdminRequestError ? reason : new AdminRequestError(errorMessage(reason));
      const current = conflictIn(failure);
      if (current) {
        // The answer to an earlier request got lost: the server already has this text.
        if (sameSnapshot(current.snapshot, sent)) this.accept(sent, current.version);
        else this.stop(current);
        return;
      }
      const isTemporary = !failure.status || failure.status >= 500;
      this.failures = isTemporary ? this.failures + 1 : 0;
      this.setState({ status: 'failed', message: failure.message, field: failure.field });
    }
  }

  private accept(sent: Snapshot, version: number) {
    this.version = version;
    this.failures = 0;
    if (this.unsaved === sent) {
      this.unsaved = null;
      this.options.backup.clear();
      this.setState({ status: 'saved' });
      return;
    }
    this.unsavedSince = Date.now();
    if (this.unsaved) this.options.backup.keep({ snapshot: this.unsaved, baseVersion: version });
    this.setState({ status: 'unsaved' });
    this.schedule(PAUSE);
  }
}
