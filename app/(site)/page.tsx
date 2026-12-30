import { loadPageTexts } from '@/lib/site-settings';
import Hero from './home/hero';
import InterestBoard from './home/interest-board';
import { isShown, loadHomeSettings, loadHomeUpdates, loadProfile } from './home/load-home';
import Updates from './home/updates';

export default async function HomePage() {
  const [profile, { home: texts }, settings, updates] = await Promise.all([
    loadProfile(),
    loadPageTexts(),
    loadHomeSettings(),
    loadHomeUpdates(),
  ]);

  return (
    <>
      <Hero profile={profile} introduction={texts.introduction} place={texts.place} />
      <div id="explore">
        {isShown(settings, 'interests') && <InterestBoard texts={texts} />}
        {isShown(settings, 'updates') && <Updates texts={texts} rightNow={settings.now} updates={updates} />}
      </div>
    </>
  );
}
