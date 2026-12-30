'use client';

import LoadingFailed from '../loading-failed';

export default function JourneyError({ reset }: { reset: () => void }) {
  return <LoadingFailed label="Journey" onRetry={reset} />;
}
