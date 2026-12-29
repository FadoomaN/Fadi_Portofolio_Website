'use client';

import { TextField } from '../components/field';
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

// The home page shows this one while no other is chosen.
const DEFAULT_PORTRAIT: ImageValue = {
  src: '/fadi-gray-suit.jpg',
  alt: 'Fadi Al Hazim wearing a gray suit',
  focalX: 50,
  focalY: 50,
};

export default function ProfileEditor() {
  return (
    <Screen title="Profile" description="Your name, title and portrait, as visitors meet them on the home page.">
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
            <Section title="Portrait">
              <ImageField
                label="Portrait"
                isRequired
                shapes={['portrait']}
                value={value.portrait ?? DEFAULT_PORTRAIT}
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
