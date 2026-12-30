'use client';

import { useState } from 'react';
import { CheckField, FieldFrame } from '../components/field';
import { Screen, Section } from '../components/screen';
import StoredForm from '../components/stored-form';
import { openPath } from '../content/content-kinds';
import { confirmDiscard } from '../unsaved-changes';

type Rules = { holdAll: boolean; holdLinks: boolean; words: string[]; updatedAt: string };

export default function CommentRules() {
  return (
    <Screen
      title="Rules for comments"
      description="Which comments wait until you have read them. Until then, visitors don’t see them."
      actions={
        <button
          type="button"
          className="admin-button"
          onClick={() => {
            if (confirmDiscard()) openPath('/comments');
          }}
        >
          Back to comments
        </button>
      }
    >
      <StoredForm<Rules> path="/api/admin/comment-rules" label="Save rules">
        {({ value, change, problemOf }) => (
          <Section
            title="Wait for me"
            description="New rules apply to new comments. Those that are public stay public."
          >
            <div className="is-wide">
              <CheckField label="Every comment" checked={value.holdAll} onChange={(holdAll) => change({ holdAll })} />
            </div>
            {!value.holdAll && (
              <>
                <div className="is-wide">
                  <CheckField
                    label="Comments with a link"
                    checked={value.holdLinks}
                    onChange={(holdLinks) => change({ holdLinks })}
                  />
                </div>
                <div className="is-wide">
                  <WordsField
                    words={value.words}
                    problem={problemOf('words')}
                    onChange={(words) => change({ words })}
                  />
                </div>
              </>
            )}
          </Section>
        )}
      </StoredForm>
    </Screen>
  );
}

type WordsProps = { words: string[]; problem: string; onChange: (words: string[]) => void };

const wordsIn = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

/** Keeps the text as typed, because an empty line at the end is where the next word goes. */
function WordsField({ words, problem, onChange }: WordsProps) {
  const [typed, setTyped] = useState('');
  const stored = words.join('\n');
  const isTyped = wordsIn(typed).join('\n') === stored;
  return (
    <FieldFrame
      label="Comments with one of these words"
      problem={problem}
      hint="One word or phrase on each line. Capital letters make no difference."
    >
      <textarea
        rows={6}
        value={isTyped ? typed : stored}
        aria-invalid={Boolean(problem)}
        onChange={(event) => {
          setTyped(event.target.value);
          onChange(wordsIn(event.target.value));
        }}
      />
    </FieldFrame>
  );
}
