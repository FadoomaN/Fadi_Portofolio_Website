import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import NewsArticle from '../news-article';
import SiteHeader from '../../site-header';
import RichTextRenderer from '../../rich-text-renderer';
import ProjectBlocks from '../../projects/project-blocks';
import { documentToBlocks } from '@/lib/content-document';
import { followRedirect } from '@/lib/content-redirects';
import { newsExcerpt, newsText } from '@/lib/news';
import { sharingMetadata } from '@/lib/sharing-metadata';
import { createServerSupabaseClient } from '@/lib/supabase/server';

const DESCRIPTION = 'News and updates from Fadi Al Hazim.';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const db = await createServerSupabaseClient();
  const { data } = await db
    .from('manual_news')
    .select('title,summary,body,document,share_title,share_description,media_reference,media_alt')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (!data) return { title: 'News — Fadi Al Hazim', description: DESCRIPTION };
  return sharingMetadata({
    title: data.share_title || data.title,
    within: ['News'],
    description: data.share_description || newsExcerpt(newsText(data), 157) || DESCRIPTION,
    path: `/news/${slug}`,
    image: { src: data.media_reference, alt: data.media_alt },
  });
}

export default async function NewsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = await createServerSupabaseClient();
  const { data: post } = await db
    .from('manual_news')
    .select('title,body,document,media_reference,media_alt,media_position_x,media_position_y,published_at')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (!post) {
    await followRedirect(db, 'news', slug, (current) => `/news/${current}`);
    notFound();
  }
  const cover = post.media_reference
    ? {
        src: post.media_reference,
        alt: post.media_alt ?? '',
        focalX: post.media_position_x,
        focalY: post.media_position_y,
      }
    : null;
  return (
    <>
      <SiteHeader />
      <div className="engineering-surface">
        <main className="news-detail">
          <article>
            <Link href="/" className="news-back">
              ← BACK TO HOME
            </Link>
            <NewsArticle title={post.title} publishedAt={post.published_at} cover={cover}>
              {post.document ? (
                <ProjectBlocks
                  blocks={documentToBlocks(post.document, { headingBlocks: false })}
                  repository={null}
                  plain
                />
              ) : (
                <RichTextRenderer value={post.body} fallback={post.body} />
              )}
            </NewsArticle>
          </article>
        </main>
      </div>
    </>
  );
}
