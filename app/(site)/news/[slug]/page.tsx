import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Prose from '@/app/components/prose';
import { documentToBlocks } from '@/lib/content-document';
import { followRedirect } from '@/lib/content-redirects';
import { formatDate } from '@/lib/format-date';
import { newsDescription } from '@/lib/news';
import { storedImage } from '@/lib/server/image-input';
import { sharingMetadata } from '@/lib/sharing-metadata';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import ArticleLayout from '../../article-layout';
import CopyLink from '../../copy-link';
import InnerPage from '../../inner-page';
import NeighbourLinks from '../../neighbour-links';
import ProjectBlocks from '../../projects/project-blocks';
import { getNewsPost, loadOtherNews } from '../load-news';
import NewsArticle from '../news-article';

const DESCRIPTION = 'News and updates from Fadi Al Hazim.';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getNewsPost(slug);
  if (!post) return { title: 'News — Fadi Al Hazim', description: DESCRIPTION };
  return sharingMetadata({
    title: post.share_title || post.title,
    within: ['News'],
    description: post.share_description || newsDescription(post) || DESCRIPTION,
    path: `/news/${slug}`,
    image: { src: post.media_reference, alt: post.media_alt },
  });
}

export default async function NewsPage({ params }: Props) {
  const { slug } = await params;
  const post = await findPost(slug);
  const others = await loadOtherNews(post.id);
  const neighbours = others.map(({ happenedAt, title, path }) => ({ direction: formatDate(happenedAt), title, path }));
  const cover = storedImage(post.media_reference, post.media_alt, post.media_position_x, post.media_position_y);
  return (
    <InnerPage trail={[{ title: 'News', path: '/news' }]} current={post.title}>
      <ArticleLayout
        aside={
          <NeighbourLinks
            label="More news"
            neighbours={neighbours}
            all={{ direction: 'Archive', title: 'All news', path: '/news' }}
          />
        }
      >
        <NewsArticle title={post.title} publishedAt={post.published_at} cover={cover} actions={<CopyLink />}>
          {post.document ? (
            <ProjectBlocks blocks={documentToBlocks(post.document, { headingBlocks: false })} repository={null} />
          ) : (
            <Prose text={post.body} />
          )}
        </NewsArticle>
      </ArticleLayout>
    </InnerPage>
  );
}

/** Finds the post, or sends the visitor on when it has a new address. */
async function findPost(slug: string) {
  const post = await getNewsPost(slug);
  if (post) return post;
  const db = await createServerSupabaseClient();
  await followRedirect(db, 'news', slug, (current) => `/news/${current}`);
  notFound();
}
