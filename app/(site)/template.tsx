/** Next.js draws a template again for every page, which starts the short entrance of the new one. */
export default function PageEntrance({ children }: { children: React.ReactNode }) {
  return <div className="page">{children}</div>;
}
