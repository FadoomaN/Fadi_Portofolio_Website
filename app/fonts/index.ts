import localFont from 'next/font/local';

const text = localFont({
  src: './manrope/manrope.woff2',
  weight: '200 800',
  variable: '--font-text',
  fallback: ['Arial', 'sans-serif'],
});

const heading = localFont({
  src: './space-grotesk/space-grotesk.woff2',
  weight: '300 700',
  variable: '--font-heading',
  fallback: ['Arial', 'sans-serif'],
});

const mono = localFont({
  src: './ibm-plex-mono/ibm-plex-mono.woff2',
  weight: '500',
  variable: '--font-mono',
  fallback: ['Consolas', 'monospace'],
});

export const fontVariables = [text, heading, mono].map(({ variable }) => variable).join(' ');
