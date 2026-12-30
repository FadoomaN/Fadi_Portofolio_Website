'use client';

import { useState } from 'react';
import { filterContent } from '@/lib/filter-content';
import type { StorySummary } from '@/lib/journey';
import Timeline from '../timeline/timeline';
import TimelineEntry from '../timeline/timeline-entry';
import styles from './story-list.module.css';

type Props = { stories: StorySummary[]; thread: { slug: string; title: string } };

/** With fewer stories than this, looking is faster than searching. */
const ENOUGH_TO_SEARCH = 8;

/** The stories of a thread along a line, with a search field once there are many. */
export default function StoryList({ stories, thread }: Props) {
  const [query, setQuery] = useState('');
  const found = filterContent(stories, query, (story) => [story.title, story.description]);

  if (!stories.length) return <p className={styles.note}>The first story is on its way.</p>;
  return (
    <section className={styles.stories} aria-label="Stories">
      {stories.length >= ENOUGH_TO_SEARCH && (
        <label className={styles.search}>
          <span>Find a story</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
      )}
      <p className={styles.result} role="status">
        {query && !found.length ? `Nothing in ${thread.title} matches “${query}”.` : ''}
      </p>
      <Timeline label={`Stories in ${thread.title}`}>
        {found.map((story) => (
          <TimelineEntry
            href={`/journey/${thread.slug}/${story.slug}`}
            title={story.title}
            summary={story.description}
            date={story.date}
            image={story.image}
            key={story.id}
          />
        ))}
      </Timeline>
    </section>
  );
}
