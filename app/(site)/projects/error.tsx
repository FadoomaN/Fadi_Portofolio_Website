'use client';

import LoadingFailed from '../loading-failed';

export default function ProjectsError({ reset }: { reset: () => void }) {
  return <LoadingFailed label="Projects" onRetry={reset} />;
}
