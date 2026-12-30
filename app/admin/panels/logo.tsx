'use client';

import { NORMAL_PLACEMENT, PLACEMENT_LIMITS, type Logo, type LogoPlacement } from '@/lib/logo';
import { CheckField, RangeField } from '../components/field';
import ImageField from '../components/image-field';
import { Screen, Section } from '../components/screen';
import StoredForm from '../components/stored-form';
import LogoPreviews from './logo-previews';
import './logo.css';

/** The logo is stored with the other settings of the website, which are sent back as they came. */
type Website = { logo: Logo | null; updatedAt: string };

export default function LogoPanel() {
  return (
    <Screen title="Logo" description="At the top of every page, on every processor and in the browser tab.">
      <StoredForm<Website> path="/api/admin/settings/site" label="Save logo">
        {({ value: { logo }, change, problemOf }) => {
          const adjust = (changes: Partial<Logo>) => {
            if (logo) change({ logo: { ...logo, ...changes } });
          };
          return (
            <>
              <Section title="Image" description="Without an image, the website shows the letters FAH.">
                <div className="is-wide">
                  <ImageField
                    label="Logo"
                    value={logo && { src: logo.src, alt: '', focalX: 50, focalY: 50 }}
                    isDecorative
                    emptyText="The letters FAH"
                    removeLabel="Use the letters FAH again"
                    problem={problemOf('logo')}
                    hint="A wide PNG or WebP with a transparent background works best. The browser tab is very small, so a long logo is hard to read there."
                    onChange={(image) => change({ logo: image && { followsTheme: false, ...logo, src: image.src } })}
                  />
                </div>
                {logo && (
                  <div className="is-wide">
                    <CheckField
                      label="Draw it in the colour of the text"
                      checked={logo.followsTheme}
                      onChange={(followsTheme) => adjust({ followsTheme })}
                    />
                    <small>
                      For a logo in one colour, so that it shows on both light and dark. It needs a transparent
                      background.
                    </small>
                  </div>
                )}
              </Section>
              {logo && <PlacementSection placement={{ ...NORMAL_PLACEMENT, ...logo }} onChange={adjust} />}
              <Section
                title="How it looks"
                description="Every place where visitors see it. Nothing changes until you save."
              >
                <LogoPreviews logo={logo} />
              </Section>
            </>
          );
        }}
      </StoredForm>
    </Screen>
  );
}

type PlacementProps = { placement: LogoPlacement; onChange: (changes: Partial<LogoPlacement>) => void };

function PlacementSection({ placement, onChange }: PlacementProps) {
  const range = (field: keyof LogoPlacement, label: string, hint?: string) => (
    <RangeField
      label={label}
      hint={hint}
      value={placement[field]}
      limits={PLACEMENT_LIMITS[field]}
      onChange={(value) => onChange({ [field]: value })}
    />
  );
  return (
    <Section title="Size and position" description="The same on every processor, small and large.">
      {range('headerSize', 'Size at the top of the page')}
      {range('processorSize', 'Size on the processors')}
      {range('processorX', 'Sideways on the processors', 'Below zero moves it to the left.')}
      {range('processorY', 'Up and down on the processors', 'Below zero moves it up.')}
      <div className="admin-actions is-wide">
        <button type="button" className="admin-button" onClick={() => onChange(NORMAL_PLACEMENT)}>
          Use the normal size and position
        </button>
      </div>
    </Section>
  );
}
