import { revalidatePath } from 'next/cache';
import { prepareAboutSections, type AboutSectionRecord } from '@/lib/about';
import { InputError } from '@/lib/input-error';
import { adminRoute, conflict, type AdminDatabase } from '@/lib/server/admin-route';
import { readImageInput, storedImage } from '@/lib/server/image-input';
import { readText, readUpdatedAt, requireFields } from '@/lib/server/project-input';
import { result } from '@/lib/server/query';

function present({ intro, updated_at }: { intro: string; updated_at: string }, sections: AboutSectionRecord[]) {
  return {
    intro,
    sections: sections.map((section) => ({
      id: section.id,
      label: section.label,
      heading: section.heading,
      body: section.body,
      meta: section.meta,
      image: storedImage(
        section.media_reference,
        section.media_alt,
        section.media_position_x,
        section.media_position_y,
      ),
      imageSide: section.media_position,
      imageShape: section.media_shape,
    })),
    updatedAt: updated_at,
  };
}

async function load(db: AdminDatabase) {
  const [about, sections] = await Promise.all([
    db.from('about_content').select('intro,updated_at').eq('id', 1).single().then(result),
    db.from('about_sections').select('*').eq('about_id', 1).order('sort_order').order('created_at').then(result),
  ]);
  return present(about as { intro: string; updated_at: string }, (sections ?? []) as AboutSectionRecord[]);
}

function readSections(value: unknown) {
  if (!Array.isArray(value)) throw new InputError('The sections are invalid.', 'sections');
  return prepareAboutSections(
    value.map((section: Record<string, unknown> | null) => {
      if (!section || typeof section !== 'object') throw new InputError('A section is invalid.', 'sections');
      requireFields(section, ['label', 'heading', 'body', 'meta', 'image']);
      const image = readImageInput(section.image, 'sections', 'An image');
      return {
        ...section,
        media_reference: image?.src,
        media_alt: image?.alt,
        media_position_x: image?.focalX,
        media_position_y: image?.focalY,
        media_position: section.imageSide,
        media_shape: section.imageShape,
      };
    }),
  );
}

export const GET = adminRoute(({ db }) => load(db));

export const PUT = adminRoute(async ({ db, readBody }) => {
  const body = await readBody();
  requireFields(body, ['intro', 'sections']);
  const intro = readText(body, 'intro', 'Introduction', 20_000);
  const { data, error } = await db.rpc('save_about_version', {
    p_intro: intro,
    p_sections: readSections(body.sections),
    p_updated_at: readUpdatedAt(body),
  });
  if (error?.code === 'CV409') throw conflict(await load(db));
  if (error) throw new Error(error.message);
  revalidatePath('/about');
  return present(data.record, data.sections);
});
