import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import SiteHeader from '../../site-header';
import RichTextRenderer from '../../rich-text-renderer';
import ProjectBlocks from '../../projects/project-blocks';
import { documentToBlocks } from '@/lib/content-document';
import { followRedirect } from '@/lib/content-redirects';
import { newsExcerpt, newsText } from '@/lib/news';
import { createServerSupabaseClient } from '@/lib/supabase/server';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const db = await createServerSupabaseClient();
  const { data } = await db.from('manual_news').select('title,summary,body,document').eq('slug', slug).eq('status', 'published').maybeSingle();
  return {
    title: data ? `${data.title} — News — Fadi Al Hazim` : 'News — Fadi Al Hazim',
    description: data ? newsExcerpt(newsText(data), 157) || 'News and updates from Fadi Al Hazim.' : 'News and updates from Fadi Al Hazim.',
  };
}

export default async function NewsPage({params}:{params:Promise<{slug:string}>}){
  const {slug}=await params; const db=await createServerSupabaseClient();
  const {data:post}=await db.from('manual_news').select('title,body,document,media_reference,media_alt,media_position_x,media_position_y,published_at').eq('slug',slug).eq('status','published').maybeSingle();
  if(!post){await followRedirect(db,'news',slug,(current)=>`/news/${current}`);notFound();}
  const date = new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Europe/Stockholm'}).format(new Date(post.published_at));
  return <><SiteHeader /><div className="engineering-surface"><main className="news-detail"><article><Link href="/" className="news-back">← BACK TO HOME</Link><header className="news-detail-header"><p>NEWS / {date} CET</p><h1>{post.title}</h1><span className="news-detail-divider" aria-hidden="true" /></header>{post.media_reference&&<figure><img src={post.media_reference} alt={post.media_alt??''} style={{objectPosition:`${post.media_position_x}% ${post.media_position_y}%`}} /></figure>}<div className="news-detail-body">{post.document?<ProjectBlocks blocks={documentToBlocks(post.document,{headingBlocks:false})} repository={null} plain />:<RichTextRenderer value={post.body} fallback={post.body} />}</div></article></main></div></>;
}
