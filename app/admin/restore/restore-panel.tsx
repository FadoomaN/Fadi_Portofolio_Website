'use client';

import { useState } from 'react';
import { FieldFrame } from '../components/field';
import { Screen, Section } from '../components/screen';
import { listItems } from '../content/content-api';
import { formatMoment, openPath } from '../content/content-kinds';
import { useAction } from '../use-action';
import { readCopy, type Copy } from './read-copy';
import RestoreList, { type Places } from './restore-list';

/** Where the items of the copy are now. An item that is in neither list is gone. */
async function findPlaces(): Promise<Places> {
  const [present, trashed] = await Promise.all([listItems(''), listItems('state=trashed')]);
  return {
    present: new Set(present.items.map(({ id }) => id)),
    trashed: new Set(trashed.items.map(({ id }) => id)),
  };
}

export default function RestorePanel() {
  const [opened, setOpened] = useState<{ copy: Copy; places: Places } | null>(null);
  const action = useAction();
  const open = (file: File | undefined) => {
    if (!file) return;
    void action.run(async () => {
      setOpened(null);
      const copy = readCopy(await file.text());
      setOpened({ copy, places: await findPlaces() });
    });
  };

  return (
    <Screen
      title="Restore from a copy"
      description="Brings back stories, projects, dev logs and news from a copy that you downloaded. Each one comes back as a draft, and visitors see nothing until you publish it. Where a public item had a draft, the copy has the draft only."
      actions={
        <button type="button" className="admin-button" onClick={() => openPath('/status')}>
          Back to system status
        </button>
      }
    >
      <Section
        title="The copy"
        description="The file is read on this device. Images are not in it: one that was deleted for good has to be uploaded again."
      >
        <div className="is-wide">
          <FieldFrame label="File" problem={action.error} hint="A file from “Download a copy” under System status.">
            <input
              type="file"
              accept="application/json,.json"
              disabled={action.busy}
              onChange={(event) => open(event.target.files?.[0])}
            />
          </FieldFrame>
        </div>
        {action.busy && <p role="status">Reading the copy…</p>}
      </Section>
      {opened && (
        <Section
          title="In the copy"
          description={opened.copy.exportedAt && `Downloaded ${formatMoment(opened.copy.exportedAt)}.`}
        >
          <div className="is-wide">
            <RestoreList key={opened.copy.exportedAt} items={opened.copy.items} places={opened.places} />
          </div>
        </Section>
      )}
    </Screen>
  );
}
