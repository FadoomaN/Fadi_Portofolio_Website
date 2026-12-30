import { formatMonth } from '@/lib/format-date';
import { storedImage, type Image } from '@/lib/server/image-input';
import { allRows } from '@/lib/server/query';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export type Experience = {
  id: string;
  role: string;
  organization: string;
  /** Such as "Dec 2023 – May 2026". */
  period: string;
  isCurrent: boolean;
  details: string[];
  summary: string;
  image: Image | null;
};

type Stored = {
  id: string;
  role: string;
  organization: string;
  employment_type: string;
  location: string;
  summary: string;
  start_date: string;
  end_date: string | null;
  is_current: boolean;
  image_reference: string | null;
  image_alt: string;
  image_focal_x: number;
  image_focal_y: number;
};

const COLUMNS =
  'id,role,organization,employment_type,location,summary,start_date,end_date,is_current,image_reference,image_alt,image_focal_x,image_focal_y';

/** Every published experience, in the owner's order. */
export async function loadExperiences(): Promise<Experience[]> {
  const db = await createServerSupabaseClient();
  const rows = await allRows<Stored>((first, last) =>
    db
      .from('experiences')
      .select(COLUMNS)
      .eq('status', 'published')
      .order('sort_order')
      .order('start_date', { ascending: false })
      .order('id')
      .range(first, last),
  );
  return rows.map(present);
}

const present = (row: Stored): Experience => ({
  id: row.id,
  role: row.role,
  organization: row.organization,
  period: periodOf(row),
  isCurrent: row.is_current,
  details: [row.location, capitalize(row.employment_type)].filter(Boolean),
  summary: row.summary,
  image: storedImage(row.image_reference, row.image_alt, row.image_focal_x, row.image_focal_y),
});

function periodOf({ start_date, end_date, is_current }: Stored) {
  const start = formatMonth(start_date);
  if (is_current) return `${start} – now`;
  const end = end_date ? formatMonth(end_date) : start;
  return end === start ? start : `${start} – ${end}`;
}

const capitalize = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);
