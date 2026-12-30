import PageHeading from '@/app/components/page-heading';

/** Shown when the database does not answer. */
export default function LoadingFailed({ label, onRetry }: { label: string; onRetry: () => void }) {
  return (
    <section className="page-section">
      <div className="page-width">
        <PageHeading label={label} title="Not available right now" />
        <p style={{ margin: '1.5rem 0' }}>Nothing is lost. Please try again in a moment.</p>
        <button className="button button-primary" type="button" onClick={onRetry}>
          Try again
        </button>
      </div>
    </section>
  );
}
