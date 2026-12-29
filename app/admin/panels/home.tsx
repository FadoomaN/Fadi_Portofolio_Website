'use client';

import { FieldFrame } from '../components/field';
import OrderButtons, { moved } from '../components/order-buttons';
import { Screen, Section } from '../components/screen';
import StoredForm, { type StoredFields } from '../components/stored-form';
import type { ContentKind, ListedItem } from '../content/content-api';
import { KINDS } from '../content/content-kinds';
import { Loading, useLoaded } from '../use-loaded';

type Home = { now: string; pinned: { kind: ContentKind; id: string }[]; sections: unknown[]; updatedAt: string };

const NOW_MAX = 280;
const PINS_MAX = 12;

export default function HomePanel() {
  return (
    <Screen
      title="Home page"
      description="What visitors meet first. They can’t see these settings yet: they appear together with the new design."
    >
      <StoredForm<Home> path="/api/admin/settings/home" label="Save home page">
        {(fields) => (
          <>
            <Section title="Right now" description="What you are working on or thinking about, in a sentence or two.">
              <div className="is-wide">
                <FieldFrame
                  label="Text"
                  problem={fields.problemOf('now')}
                  hint={`${fields.value.now.length} of ${NOW_MAX} characters.`}
                >
                  <textarea
                    rows={3}
                    maxLength={NOW_MAX}
                    value={fields.value.now}
                    onChange={(event) => fields.change({ now: event.target.value })}
                  />
                </FieldFrame>
              </div>
            </Section>
            <Section title="Pinned" description={`Up to ${PINS_MAX} items that stay at the top, in this order.`}>
              <Pins {...fields} />
            </Section>
          </>
        )}
      </StoredForm>
    </Screen>
  );
}

function Pins({ value: { pinned }, change, problemOf }: StoredFields<Home>) {
  const { result, error, retry } = useLoaded<{ items: ListedItem[] }>('/api/admin/items');
  if (!result) return <Loading error={error} retry={retry} />;
  const isPublic = ({ state }: ListedItem) => state === 'live' || state === 'changed';
  const available = result.items.filter((item) => isPublic(item) && !pinned.some(({ id }) => id === item.id));
  const add = (id: string) => {
    const item = available.find((candidate) => candidate.id === id);
    if (item) change({ pinned: [...pinned, { kind: item.kind, id }] });
  };
  return (
    <>
      <ol className="admin-stack is-wide">
        {pinned.map(({ kind, id }, index) => {
          const item = result.items.find((candidate) => candidate.id === id);
          const name = item?.title || 'An item that is gone';
          return (
            <li key={id}>
              <div className="admin-stack-row">
                <span>
                  <strong>{name}</strong> {KINDS[kind].name}
                  {(!item || !isPublic(item)) && ', not public, so it is skipped'}
                </span>
                <OrderButtons
                  name={name}
                  index={index}
                  count={pinned.length}
                  onMove={(direction) => change({ pinned: moved(pinned, index, direction) })}
                />
                <button
                  type="button"
                  className="admin-button"
                  aria-label={`Unpin ${name}`}
                  onClick={() => change({ pinned: pinned.filter((pin) => pin.id !== id) })}
                >
                  Unpin
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="is-wide">
        <FieldFrame
          label="Pin an item"
          problem={problemOf('pinned')}
          hint={pinned.length >= PINS_MAX ? 'Unpin something first.' : 'Only what is public can be pinned.'}
        >
          <select
            value=""
            disabled={pinned.length >= PINS_MAX || !available.length}
            onChange={(event) => add(event.target.value)}
          >
            <option value="">{available.length ? 'Choose…' : 'Nothing more to pin'}</option>
            {available.map(({ kind, id, title }) => (
              <option key={id} value={id}>
                {title || 'Untitled'} ({KINDS[kind].name.toLowerCase()})
              </option>
            ))}
          </select>
        </FieldFrame>
      </div>
    </>
  );
}
