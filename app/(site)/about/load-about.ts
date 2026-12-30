import type { AboutSectionRecord } from '@/lib/about';
import { siteContent } from '@/app/site-content';
import { storedImage, type Image } from '@/lib/server/image-input';
import { result } from '@/lib/server/query';
import { slugify } from '@/lib/slug';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export type AboutSection = {
  /** Also the end of its address, such as /about#martial-arts. */
  id: string;
  heading: string;
  label: string;
  body: string;
  meta: string;
  shape: AboutSectionRecord['media_shape'];
  photo: Image;
};

export async function loadAbout(): Promise<{ introduction: string; sections: AboutSection[] }> {
  const db = await createServerSupabaseClient();
  const [about, sections, profile] = await Promise.all([
    db.from('about_content').select('intro').eq('id', 1).maybeSingle(),
    db.from('about_sections').select('*').eq('about_id', 1).order('sort_order').order('created_at'),
    db
      .from('site_profile')
      .select('portrait_media_reference,portrait_alt,portrait_focal_x,portrait_focal_y')
      .eq('id', 1)
      .maybeSingle(),
  ]);
  const owner = result(profile);
  const chosenPortrait = storedImage(
    owner?.portrait_media_reference,
    owner?.portrait_alt,
    owner?.portrait_focal_x,
    owner?.portrait_focal_y,
  );
  const portrait = chosenPortrait ?? siteContent.profile.portrait;
  const records = result(sections) as AboutSectionRecord[];
  return {
    introduction: result(about)?.intro ?? '',
    sections: records.map((record, index) => presentSection(record, records.slice(0, index), portrait)),
  };
}

/** A section without its own photo shows the owner's portrait. */
function presentSection(record: AboutSectionRecord, earlier: AboutSectionRecord[], portrait: Image) {
  const { heading, label, body, meta, media_shape: shape } = record;
  const photo = storedImage(record.media_reference, record.media_alt, record.media_position_x, record.media_position_y);
  return { id: addressOf(record, earlier), heading, label, body, meta, shape, photo: photo ?? portrait };
}

/** Two sections may have the same heading, and some headings have no letters that fit an address. */
function addressOf(record: AboutSectionRecord, earlier: AboutSectionRecord[]) {
  const address = slugify(record.heading);
  const isTaken = earlier.some(({ heading }) => slugify(heading) === address);
  return address && !isTaken ? address : `section-${record.id}`;
}
