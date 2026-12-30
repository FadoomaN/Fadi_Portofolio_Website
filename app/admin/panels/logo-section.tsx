'use client';

import { LogoProvider } from '@/app/components/logo';
import Monogram from '@/app/components/monogram';
import Processor from '@/app/components/processor';
import type { Logo } from '@/lib/logo';
import { CheckField } from '../components/field';
import ImageField from '../components/image-field';
import { Section } from '../components/screen';
import './logo-section.css';

type Props = { logo: Logo | null; problem: string; onChange: (logo: Logo | null) => void };

export default function LogoSection({ logo, problem, onChange }: Props) {
  return (
    <Section title="Logo" description="In the top left corner of every page, and on the processors.">
      <div className="is-wide">
        <ImageField
          label="Logo"
          value={logo && { src: logo.src, alt: '', focalX: 50, focalY: 50 }}
          isDecorative
          emptyText="The letters FAH"
          removeLabel="Use the letters FAH again"
          problem={problem}
          hint="A wide PNG or WebP with a transparent background works best."
          onChange={(image) => onChange(image && { src: image.src, followsTheme: logo?.followsTheme ?? false })}
        />
      </div>
      {logo && (
        <div className="is-wide">
          <CheckField
            label="Draw it in the colour of the text"
            checked={logo.followsTheme}
            onChange={(followsTheme) => onChange({ ...logo, followsTheme })}
          />
          <small>
            For a logo in one colour, so that it shows on both light and dark. It needs a transparent background.
          </small>
        </div>
      )}
      <LogoProvider logo={logo}>
        <div className="logo-previews is-wide" role="group" aria-label="How the logo looks">
          <figure>
            <div className="logo-preview always-dark">
              <Monogram />
            </div>
            <figcaption>Dark theme</figcaption>
          </figure>
          <figure>
            <div className="logo-preview is-light">
              <Monogram />
            </div>
            <figcaption>Light theme</figcaption>
          </figure>
          <figure>
            <div className="logo-preview always-dark is-processor">
              <Processor />
            </div>
            <figcaption>On a processor</figcaption>
          </figure>
        </div>
      </LogoProvider>
    </Section>
  );
}
