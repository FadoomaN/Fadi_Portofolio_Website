import type { Viewport } from 'next';
import Blueprint from '@/app/shell/blueprint';
import ConsoleGreeting from '@/app/shell/console-greeting';
import Overclock from '@/app/shell/overclock';
import PageChange from '@/app/shell/page-change';
import SiteShell from '@/app/shell/site-shell';
import ViewCounter from '@/app/view-counter';

export const viewport: Viewport = { themeColor: '#06090b', viewportFit: 'cover' };

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteShell>
      {children}
      <PageChange />
      <Blueprint />
      <Overclock />
      <ConsoleGreeting />
      <ViewCounter />
    </SiteShell>
  );
}
