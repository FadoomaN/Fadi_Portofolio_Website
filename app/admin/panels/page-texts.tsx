'use client';

import { isLongText, longestText, SITE_TEXTS, type PageTexts } from '@/lib/page-texts';
import { FieldFrame, TextField } from '../components/field';
import { Screen, Section } from '../components/screen';
import StoredForm from '../components/stored-form';
import { SITE_MENU_PATH } from '../content/content-kinds';
import { follow } from '../content/item-rows';

type Page = keyof PageTexts;
type Stored = PageTexts & { updatedAt: string };

/** The compiler refuses a page or a text of the website that has no name here, so none is left out of the screen. */
type Field = { [Name in Page]: keyof PageTexts[Name] }[Page];

const PAGES: Record<Page, string> = {
  home: 'Home',
  news: 'News',
  newsletter: 'Newsletter form',
  about: 'About',
  journey: 'Journey',
  projects: 'Projects',
  experiences: 'Experience',
  contact: 'Contact',
  footer: 'Footer',
};

const LABELS: Record<Field, string> = {
  label: 'Small line above the heading',
  heading: 'Heading',
  introduction: 'Introduction',
  formHeading: 'Heading over the form',
  sent: 'After a message was sent',
  tagline: 'Line under your name',
  closing: 'Last line',
  place: 'Where you are',
  fitnessName: 'Interest at the top left',
  fitness: 'What it says',
  healthName: 'Interest at the middle left',
  health: 'What it says',
  nutritionName: 'Interest at the bottom left',
  nutrition: 'What it says',
  businessName: 'Interest at the top right',
  business: 'What it says',
  softwareName: 'Interest at the middle right',
  software: 'What it says',
  gamingName: 'Interest at the bottom right',
  gaming: 'What it says',
  updatesHeading: 'Heading over the news',
  updatesIntroduction: 'Text beside the news heading',
};

export default function PageTextsPanel() {
  return (
    <Screen
      title="Page texts"
      description="The words at the top of each page and in the footer. The grey text is what the website says while a field is empty."
      actions={
        <a className="admin-button" href={SITE_MENU_PATH} onClick={(event) => follow(event, SITE_MENU_PATH)}>
          Menu
        </a>
      }
    >
      <StoredForm<Stored> path="/api/admin/settings/pages" label="Save texts">
        {({ value, change, problemOf }) =>
          (Object.entries(PAGES) as [Page, string][]).map(([page, name]) => {
            const written: Record<string, string> = value[page];
            return (
              <Section key={page} title={name}>
                {Object.entries(SITE_TEXTS[page]).map(([field, own]) => (
                  <PageText
                    key={field}
                    name={field as Field}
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
  name: Field;
  value: string;
  /** What the website says while the field is empty. */
  own: string;
  problem: string;
  onChange: (text: string) => void;
};

function PageText({ name, value, own, problem, onChange }: PageTextProps) {
  const label = LABELS[name];
  const max = longestText(name);
  if (!isLongText(name))
    return <TextField label={label} value={value} placeholder={own} max={max} problem={problem} onChange={onChange} />;
  return (
    <div className="is-wide">
      <FieldFrame label={label} problem={problem}>
        <textarea
          rows={3}
          maxLength={max}
          value={value}
          placeholder={own}
          aria-invalid={Boolean(problem)}
          onChange={(event) => onChange(event.target.value)}
        />
      </FieldFrame>
    </div>
  );
}
