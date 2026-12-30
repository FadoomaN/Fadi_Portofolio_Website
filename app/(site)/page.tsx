import { loadHomeDetails, loadPageTexts, type HomeDetails } from '@/lib/site-settings';
import Hero from './home/hero';
import InterestBoard from './home/interest-board';
import { loadHomeUpdates, loadProfile } from './home/load-home';
import Updates from './home/updates';

/** A section is shown until the owner hides it. */
const isShown = ({ sections }: HomeDetails, name: 'interests' | 'updates') =>
  !sections.some((section) => section.name === name && !section.visible);

export default async function HomePage() {
  const [profile, texts, home, updates] = await Promise.all([
    loadProfile(),
    loadPageTexts(),
    loadHomeDetails(),
    loadHomeUpdates(),
  ]);

  const showsInterests = isShown(home, 'interests');
  const showsUpdates = isShown(home, 'updates');

  return (
    <>
      <Hero
        profile={profile}
        image={home.image}
        introduction={texts.home.introduction}
        place={texts.home.place}
        hasMoreBelow={showsInterests || showsUpdates}
      />
      <div id="explore">
        {showsInterests && <InterestBoard texts={texts.home} />}
        {showsUpdates && <Updates texts={texts} rightNow={home.now} updates={updates} />}
      </div>
    </>
  );
}
