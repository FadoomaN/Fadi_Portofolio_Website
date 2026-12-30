import LinkPage, { linkMetadata } from '../link-page';

const TITLE = 'Leave the newsletter';

export const metadata = linkMetadata(TITLE);

type Props = { searchParams: Promise<{ token?: string | string[] }> };

export default async function LeavePage({ searchParams }: Props) {
  const { token } = await searchParams;
  return (
    <LinkPage
      title={TITLE}
      explanation="Press the button to stop the newsletter. Your address is deleted."
      address={`/api/newsletter/leave?token=${encodeURIComponent(String(token))}`}
      button="Leave the newsletter"
      done="You have left the newsletter, and your address is deleted."
      refused="You could not be removed. Please try again."
      token={token}
    />
  );
}
