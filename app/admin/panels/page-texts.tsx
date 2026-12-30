'use client';

import { SITE_TEXTS, type PageTexts } from '@/lib/page-texts';
import { FieldFrame, TextField } from '../components/field';
import { Screen, Section } from '../components/screen';
import StoredForm from '../components/stored-form';

type Page = keyof PageTexts;
type Stored = PageTexts & { updatedAt: string };

const PAGES: [page: Page, name: string][] = [
  ['about', 'About'],
  ['journey', 'Journey'],
  ['projects', 'Projects'],
  ['experiences', 'Experiences'],
  ['contact', 'Contact'],
  ['footer', 'Footer'],
];

const FIELDS: Record<string, { label: string; isLong?: boolean }> = {
  label: { label: 'Small line above the heading' },
  heading: { label: 'Heading' },
  introduction: { label: 'Introduction', isLong: true },
  sent: { label: 'After a message was sent', isLong: true },
  tagline: { label: 'Line under your name' },
  closing: { label: 'Last line' },
};
const SHORT_MAX = 80;
const LONG_MAX = 500;

export default function PageTextsPanel() {
  return (
    <Screen
      title="Page texts"
      description="The words at the top of each page and in the footer. The grey text is what the website says while a field is empty."
    >
      <StoredForm<Stored> path="/api/admin/settings/pages" label="Save texts">
        {({ value, change, problemOf }) =>
          PAGES.map(([page, name]) => {
            const written: Record<string, string> = value[page];
            return (
              <Section key={page} title={name}>
                {Object.entries(SITE_TEXTS[page]).map(([field, own]) => (
                  <PageText
                    key={field}
                    {...FIELDS[field]}
                    value={written[field]}
                    own={own}
                    problem={problemOf(`${page}.${field}`)}
                    onChange={(text) => change({ [page]: { ...written, [field]: text } })}
                  />
                ))}
              </Section>
            );
          })
        }
      </StoredForm>
    </Screen>
  );
}

type PageTextProps = {
  label: string;
  isLong?: boolean;
  value: string;
  /** What the website says while the field is empty. */
  own: string;
  problem: string;
  onChange: (text: string) => void;
};

function PageText({ label, isLong, value, own, problem, onChange }: PageTextProps) {
  if (!isLong)
    return (
      <TextField label={label} value={value} placeholder={own} max={SHORT_MAX} problem={problem} onChange={onChange} />
    );
  return (
    <div className="is-wide">
      <FieldFrame label={label} problem={problem}>
        <textarea
          rows={3}
          maxLength={LONG_MAX}
          value={value}
          placeholder={own}
          aria-invalid={Boolean(problem)}
          onChange={(event) => onChange(event.target.value)}
        />
      </FieldFrame>
    </div>
  );
}
