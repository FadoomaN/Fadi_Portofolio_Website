import type { Viewport } from 'next';
import SiteShell from '@/app/shell/site-shell';

export const viewport: Viewport = { themeColor: '#06090b', viewportFit: 'cover' };

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
