type Props<Id extends string> = {
  label: string;
  tabs: ReadonlyArray<readonly [id: Id, name: string]>;
  chosen: Id;
  onChoose: (id: Id) => void;
};

/** Chooses which part of a list to show. */
export default function Tabs<Id extends string>({ label, tabs, chosen, onChoose }: Props<Id>) {
  return (
    <nav aria-label={label}>
      {tabs.map(([id, name]) => (
        <button key={id} type="button" aria-current={id === chosen || undefined} onClick={() => onChoose(id)}>
          {name}
        </button>
      ))}
    </nav>
  );
}
