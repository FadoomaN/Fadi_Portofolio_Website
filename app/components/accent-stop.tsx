/** A heading with the coloured full stop of this site. Headings that already end with ? or ! keep their own mark. */
export default function AccentStop({ text }: { text: string }) {
  const heading = text.trim().replace(/\.$/, '');
  if (/[?!…:]$/.test(heading)) return heading;
  return (
    <>
      {heading}
      <span className="accent-stop">.</span>
    </>
  );
}
