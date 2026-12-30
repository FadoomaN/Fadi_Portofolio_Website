'use client';

import { CheckField, TextField } from '../components/field';
import HomePictureLink from '../components/home-picture-link';
import ImageField, { type ImageValue } from '../components/image-field';
import { Screen, Section } from '../components/screen';
import StoredForm from '../components/stored-form';
import { fromLocalField, toLocalField } from '../local-time';

type Announcement = { text: string; href: string | null; endsAt: string | null };
type Website = {
  title: string;
  description: string;
  image: ImageValue | null;
  announcement: Announcement | null;
  updatedAt: string;
};

export default function WebsitePanel() {
  return (
    <Screen
      title="Website"
      description="How the website presents itself in search results and shared links, and what it announces."
    >
      <StoredForm<Website> path="/api/admin/settings/site" label="Save settings">
        {({ value, change, problemOf }) => {
          const { announcement } = value;
          const announce = (changes: Partial<Announcement>) => {
            if (announcement) change({ announcement: { ...announcement, ...changes } });
          };
          return (
            <>
              <Section
                title="Search and sharing"
                description="Used by search engines, browser tabs, and apps that show a link to your site. An empty field keeps the words that the website has today."
              >
                <TextField
                  label="Title"
                  value={value.title}
                  max={70}
                  problem={problemOf('title')}
                  onChange={(title) => change({ title })}
                />
                <TextField
                  label="Description"
                  value={value.description}
                  max={200}
                  hint="One or two sentences about who you are."
                  problem={problemOf('description')}
                  onChange={(description) => change({ description })}
                />
              </Section>
              <Section
                title="Picture for shared links"
                description={
                  <>
                    Shown in chats and social media when somebody shares your address. Visitors don’t see it on the
                    website. <HomePictureLink />
                  </>
                }
              >
                <div className="is-wide">
                  <ImageField
                    label="Image for shared links"
                    value={value.image}
                    problem={problemOf('image')}
                    hint="Apps crop it themselves. A wide image with the subject in the middle works best."
                    onChange={(image) => change({ image })}
                  />
                </div>
              </Section>
              <Section title="Announcement" description="One line at the top of the website, above the menu.">
                <CheckField
                  label="Announce something"
                  checked={Boolean(announcement)}
                  onChange={(isOn) => change({ announcement: isOn ? { text: '', href: null, endsAt: null } : null })}
                />
                {announcement && (
                  <>
                    <div className="is-wide">
                      <TextField
                        label="Text"
                        value={announcement.text}
                        max={200}
                        problem={problemOf('announcement')}
                        onChange={(text) => announce({ text })}
                      />
                    </div>
                    <TextField
                      label="Link"
                      value={announcement.href ?? ''}
                      hint="An https:// address, or a path such as /projects. It can be empty."
                      onChange={(href) => announce({ href: href || null })}
                    />
                    <TextField
                      label="Remove it after"
                      type="datetime-local"
                      value={toLocalField(announcement.endsAt)}
                      hint="Empty means that it stays."
                      onChange={(typed) => announce({ endsAt: fromLocalField(typed) })}
                    />
                  </>
                )}
              </Section>
            </>
          );
        }}
      </StoredForm>
    </Screen>
  );
}
