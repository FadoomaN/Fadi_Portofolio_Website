import type { Thread } from '@/lib/content';

export default function Overview({ experienceCount, threads, threadCount }: { experienceCount: number; threads: Thread[]; threadCount: number }) {
  return (
    <div className="admin-overview-window">
      <div className="admin-overview-heading">
        <div>
          <span>Private workspace</span>
          <h1>ADMIN<br />SYSTEM</h1>
        </div>
        <p>Manage portfolio content,<br />publishing and private messages.</p>
      </div>

      <div className="admin-quick-metrics">
        <article>
          <span>Career</span>
          <strong>{String(experienceCount).padStart(2, '0')}</strong>
          <small>Database records</small>
        </article>
        <article>
          <span>Threads</span>
          <strong>{String(threadCount).padStart(2, '0')}</strong>
          <small>Journey threads</small>
        </article>
        <article>
          <span>Published</span>
          <strong>{String(threads.filter((thread) => thread.status === 'published').length).padStart(2, '0')}</strong>
          <small>Visible Journey threads</small>
        </article>
        <article>
          <span>Drafts</span>
          <strong>{String(threads.filter((thread) => thread.status === 'draft').length).padStart(2, '0')}</strong>
          <small>Journey threads in progress</small>
        </article>
      </div>
    </div>
  );
}
