/** What a project is made with, in one line. */
export default function Technologies({ names }: { names: string[] }) {
  if (!names.length) return null;
  return (
    <ul className="technologies" aria-label="Made with">
      {names.map((name) => (
        <li key={name}>{name}</li>
      ))}
    </ul>
  );
}
