'use client';

import { siteContent } from '@/app/site-content';
import { TextField } from '../components/field';
import HomePictureLink from '../components/home-picture-link';
import ImageField, { type ImageValue } from '../components/image-field';
import { Screen, Section } from '../components/screen';
import StoredForm from '../components/stored-form';

type Profile = {
  firstName: string;
  lastName: string;
  role: string;
  kicker: string;
  portrait: ImageValue | null;
  updatedAt: string;
};

export default function ProfileEditor() {
  return (
    <Screen
      title="Profile"
      description="Your name and title on the home page, and the portrait for sections of About without their own photo."
    >
      <StoredForm<Profile> path="/api/admin/profile" label="Save profile">
        {({ value, change, problemOf }) => (
          <>
            <Section title="Name and title">
              <TextField
                label="First name"
                value={value.firstName}
                max={80}
                problem={problemOf('firstName')}
                onChange={(firstName) => change({ firstName })}
              />
              <TextField
                label="Last name"
                value={value.lastName}
                max={80}
                problem={problemOf('lastName')}
                onChange={(lastName) => change({ lastName })}
              />
              <TextField
                label="Greeting"
                value={value.kicker}
                max={80}
                hint="The short line above your name, such as “Hello, I’m”."
                problem={problemOf('kicker')}
                onChange={(kicker) => change({ kicker })}
              />
              <TextField
                label="Professional title"
                value={value.role}
                max={120}
                problem={problemOf('role')}
                onChange={(role) => change({ role })}
              />
            </Section>
            <Section
              title="Portrait"
              description={
                <>
                  Shown on the About page. <HomePictureLink />
                </>
              }
            >
              <ImageField
                label="Portrait"
                isRequired
                shapes={['portrait']}
                value={value.portrait ?? siteContent.profile.portrait}
                problem={problemOf('portrait')}
                onChange={(portrait) => change({ portrait })}
              />
            </Section>
          </>
        )}
      </StoredForm>
    </Screen>
  );
}
