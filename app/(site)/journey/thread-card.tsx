import { formatDay } from '@/lib/format-date';
import { newestStories, storyAddress, threadAddress, type ThreadSummary } from '@/lib/journey';
import OverviewCard, { CardActivity, CardLatest } from '@/app/components/overview-card';

/** A thread on the Journey page: what it is about, how much it holds and its newest story. */
export default function ThreadCard({ thread }: { thread: ThreadSummary }) {
  const { slug, title, category, description, image, stories } = thread;
  const [newest] = newestStories(stories, 1);
  return (
    <OverviewCard
      address={threadAddress(slug)}
      title={title}
      category={category}
      description={description}
      picture={image}
    >
      {newest && (
        <CardActivity>
          <span>{stories.length === 1 ? '1 story' : `${stories.length} stories`}</span>
          <CardLatest
            address={storyAddress(slug, newest.slug)}
            title={newest.title}
            date={newest.date ? { value: newest.date, text: formatDay(newest.date) } : undefined}
          />
        </CardActivity>
      )}
    </OverviewCard>
  );
}
