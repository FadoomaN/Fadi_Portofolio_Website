'use client';

import type { ReactNode } from 'react';
import LargeProcessor from '@/app/(site)/home/large-processor';
import { LogoProvider } from '@/app/components/logo';
import Monogram from '@/app/components/monogram';
import Processor from '@/app/components/processor';
import type { Logo } from '@/lib/logo';

/** The logo in every place where visitors see it, drawn by the same parts as the website. */
export default function LogoPreviews({ logo }: { logo: Logo | null }) {
  return (
    <LogoProvider logo={logo}>
      <div className="logo-previews is-wide" role="group" aria-label="How the logo looks">
        <Preview name="Top of every page, dark theme" look="is-header always-dark" isWide>
          <Monogram />
        </Preview>
        <Preview name="Top of every page, light theme" look="is-header is-light" isWide>
          <Monogram />
        </Preview>
        <Preview name="Interests, on Home" look="is-interests always-dark">
          <Processor />
        </Preview>
        <Preview name="Experience" look="is-experience always-dark">
          <Processor />
        </Preview>
        <Preview name="Large, on Home" look="is-large always-dark" isWide>
          <div className="logo-photo">
            <LargeProcessor sizes="45rem" />
          </div>
        </Preview>
      </div>
    </LogoProvider>
  );
}

type PreviewProps = { name: string; look: string; isWide?: boolean; children: ReactNode };

function Preview({ name, look, isWide, children }: PreviewProps) {
  return (
    <figure className={isWide ? 'is-wide-place' : undefined}>
      <div className={`logo-preview ${look}`}>{children}</div>
      <figcaption>{name}</figcaption>
    </figure>
  );
}
