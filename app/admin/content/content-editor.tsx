'use client';

import { useState } from 'react';
import type { Thread } from '@/lib/content';
import type { RichTextDocument } from '@/lib/rich-text';
import ContentBar, { type Question } from './content-bar';
import ContentDetails from './content-details';
import ContentHistory from './content-history';
import { KINDS } from './content-kinds';
import ContentNotices, { Confirmation } from './content-notices';
import DocumentEditor from './document-editor';
import ReleaseFields from './release-fields';
import ScheduleDialog from './schedule-dialog';
import { emptyHeadings } from './empty-headings';
import { isBlank, LOG_OUTLINES } from './log-outlines';
import TemplateDialog from './template-dialog';
import { useItemEditor, type OpenedItem } from './use-item-editor';

const asList = new Intl.ListFormat('en-GB');

export default function ContentEditor({ threads, ...opened }: OpenedItem & { threads: Thread[] }) {
  const { kind, api } = opened;
  const editor = useItemEditor(opened);
  const { snapshot, content, state, save, action, panel, previewPath, edit, editTitle, restore } = editor;
  const [question, setQuestion] = useState<Question | null>(null);
  // The headings without text when Publish was pressed. Writing ends the question, so it can't come back by itself.
  const [unfinished, setUnfinished] = useState<{ announce: boolean; headings: string[] } | null>(null);
  const isRelease = kind === 'devlog' && snapshot.fields.kind === 'release';
  const close = () => {
    setQuestion(null);
    setUnfinished(null);
  };
  const ask = (next: Question) => {
    close();
    setQuestion(next);
  };
  const publish = (announce: boolean) => {
    close();
    const headings = emptyHeadings(snapshot.body);
    if (headings.length) setUnfinished({ announce, headings });
    else void editor.publish(announce);
  };
  const write = (body: RichTextDocument) => {
    setUnfinished(null);
    edit({ body });
  };
  const answer = (task: () => Promise<unknown>) => () => {
    close();
    void task();
  };

  return (
    <div className="content-editor">
      <ContentBar editor={editor} onAsk={ask} onPublish={publish} />
      {question === 'schedule' && (
        <ScheduleDialog
          isUpdate={state === 'changed'}
          onSchedule={(publishAt, announce) => void editor.schedule(publishAt, announce)}
          onClose={close}
        />
      )}
      {question === 'template' && (
        <TemplateDialog title={snapshot.title} onSave={(name) => void editor.saveAsTemplate(name)} onClose={close} />
      )}
      {question === 'trash' && (
        <Confirmation label="Move to trash" isDanger onConfirm={answer(editor.trash)} onCancel={close}>
          {editor.isPublic && 'Visitors will no longer see this page. '}You can take it out of the trash again.
        </Confirmation>
      )}
      {question === 'discard' && (
        <Confirmation label="Discard changes" isDanger onConfirm={answer(editor.discard)} onCancel={close}>
          The draft is replaced by the version that visitors see.
        </Confirmation>
      )}
      {unfinished && (
        <Confirmation
          label="Publish anyway"
          onConfirm={answer(() => editor.publish(unfinished.announce))}
          onCancel={close}
        >
          There is no text under {asList.format(unfinished.headings.map((heading) => `“${heading}”`))}. Visitors would
          only see the {unfinished.headings.length > 1 ? 'headings' : 'heading'}.
        </Confirmation>
      )}
      <ContentNotices editor={editor} />

      <div className={`content-columns${panel ? ' has-panel' : ''}`}>
        <div className="content-document">
          <DocumentEditor key={content.key} initial={content.body} onChange={write}>
            <textarea
              className="content-title"
              aria-label="Title"
              placeholder={isRelease ? 'Release title' : `${KINDS[kind].name} title`}
              rows={1}
              maxLength={160}
              value={snapshot.title}
              onChange={(event) => editTitle(event.target.value.replace(/\s*\n\s*/g, ' '))}
            />
            {isRelease && (
              <ReleaseFields
                fields={snapshot.fields}
                problemOf={editor.problemOf}
                onVersion={editor.editVersion}
                onChanges={(changes) => edit({ fields: { ...snapshot.fields, changes } })}
              />
            )}
            {kind === 'devlog' && !isRelease && isBlank(snapshot.body) && (
              <div className="content-outlines" role="group" aria-label="Start with headings for">
                <span>Start with headings for</span>
                {LOG_OUTLINES.map((outline) => (
                  <button
                    key={outline.tag}
                    type="button"
                    className="admin-button"
                    onClick={() => editor.startFrom(outline)}
                  >
                    {outline.name}
                  </button>
                ))}
              </div>
            )}
          </DocumentEditor>
        </div>
        {panel && (
          <aside className="content-panel" aria-label={panel === 'details' ? 'Details' : 'History'}>
            <h2>{panel === 'details' ? 'Details' : 'History'}</h2>
            {panel === 'details' ? (
              <ContentDetails
                key={content.key}
                kind={kind}
                snapshot={snapshot}
                problemOf={editor.problemOf}
                threads={threads}
                isPlaced={editor.isPlaced}
                onChange={edit}
              />
            ) : (
              <ContentHistory
                key={`${state}-${content.key}`}
                api={api}
                previewPath={previewPath}
                busy={action.busy || save.status === 'conflict'}
                onRestore={(revision) => void restore(revision)}
              />
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
