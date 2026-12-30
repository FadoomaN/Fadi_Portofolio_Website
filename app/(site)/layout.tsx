import type { Viewport } from 'next';
import SiteShell from '@/app/shell/site-shell';
import ViewCounter from '@/app/view-counter';

export const viewport: Viewport = { themeColor: '#06090b', viewportFit: 'cover' };

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteShell>
      {children}
      <ViewCounter />
    </SiteShell>
  );
}
