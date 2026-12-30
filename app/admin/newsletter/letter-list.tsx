'use client';

import { useState } from 'react';
import MailNotReady from '../components/mail-not-ready';
import { Screen, Split, SplitEntry } from '../components/screen';
import { formatMoment } from '../content/content-kinds';
import { follow } from '../content/item-rows';
import { confirmDiscard } from '../unsaved-changes';
import { Loading, useLoaded } from '../use-loaded';
import LetterEditor from './letter-editor';
import {
  blankLetter,
  confirmedReaders,
  NEWSLETTER,
  progressOf,
  READER_LIST,
  type Letter,
  type Newsletter,
} from './newsletter-api';

const TEXTS = {
  title: 'Newsletter',
  description: 'Letters that you write yourself. News from Home goes out without you.',
};

export default function LetterList() {
  const { result, error, retry } = useLoaded<Newsletter>(NEWSLETTER);
  if (result) return <Letters newsletter={result} onReload={retry} />;
  return (
    <Screen {...TEXTS}>
      <Loading error={error} retry={retry} />
    </Screen>
  );
}

function Letters({ newsletter, onReload }: { newsletter: Newsletter; onReload: () => void }) {
  const [letters, setLetters] = useState(newsletter.letters);
  const [chosen, setChosen] = useState<Letter>(() => letters[0] ?? blankLetter());
  const isSending = letters.some(({ status }) => status === 'sending');

  const open = (letter: Letter) => {
    if (letter.id !== chosen.id && confirmDiscard()) setChosen(letter);
  };
  const keep = (letter: Letter) =>
    setLetters((all) => {
      const isKnown = all.some(({ id }) => id === letter.id);
      return isKnown ? all.map((other) => (other.id === letter.id ? letter : other)) : [letter, ...all];
    });
  const remove = (letter: Letter) => {
    const remaining = letters.filter(({ id }) => id !== letter.id);
    setLetters(remaining);
    setChosen(remaining[0] ?? blankLetter());
  };

  return (
    <Screen
      {...TEXTS}
      actions={
        <>
          {isSending && (
            <button type="button" className="admin-button" onClick={() => confirmDiscard() && onReload()}>
              Check again
            </button>
          )}
          <a className="admin-button" href={READER_LIST} onClick={(event) => follow(event, READER_LIST)}>
            Readers and news
          </a>
          <button type="button" className="admin-button is-primary" onClick={() => open(blankLetter())}>
            New letter
          </button>
        </>
      }
    >
      {!newsletter.canSend && <MailNotReady />}
      <Split
        listLabel="Letters"
        list={
          letters.length ? (
            letters.map((letter) => (
              <SplitEntry
                key={letter.id}
                title={letter.subject}
                detail={letter.isNews ? `News, ${progressOf(letter).toLowerCase()}` : progressOf(letter)}
                note={formatMoment(letter.updatedAt!)}
                isCurrent={letter.id === chosen.id}
                onOpen={() => open(letter)}
              />
            ))
          ) : (
            <p className="content-quiet">No letters yet.</p>
          )
        }
      >
        <LetterEditor
          key={chosen.id}
          stored={chosen}
          readerCount={confirmedReaders(newsletter)}
          lettersADay={newsletter.lettersADay}
          canSend={newsletter.canSend}
          onSaved={keep}
          onStartNew={(text) => setChosen(blankLetter(text))}
          onDeleted={remove}
        />
      </Split>
    </Screen>
  );
}
