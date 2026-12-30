import LinkPage, { linkMetadata } from '../link-page';

const TITLE = 'Confirm your subscription';

export const metadata = linkMetadata(TITLE);

type Props = { searchParams: Promise<{ token?: string | string[] }> };

export default async function ConfirmPage({ searchParams }: Props) {
  const { token } = await searchParams;
  return (
    <LinkPage
      title={TITLE}
      explanation="Press the button to get the newsletter. If you did not ask for it, close this page and nothing more is sent."
      address="/api/newsletter/confirm"
      button="Yes, send me the newsletter"
      done="You are subscribed."
      refused="Your subscription could not be confirmed. Please try again."
      token={token}
    />
  );
}
