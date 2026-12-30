'use client';

import { useState } from 'react';
import DeleteButton from '../components/delete-button';
import { Screen } from '../components/screen';
import { useAction } from '../use-action';
import { Loading, useLoaded } from '../use-loaded';
import { formatMoment, itemPath, KINDS, openPath } from './content-kinds';
import { deleteTemplate, startFromTemplate, TEMPLATES, type ListedTemplate } from './template-api';

export default function TemplateList() {
  const { result, error, retry } = useLoaded<{ templates: ListedTemplate[] }>(TEMPLATES);
  return (
    <Screen
      title="Templates"
      description="Starting points for new items. To make one, open an item and choose “Save as a template” under More."
      actions={
        <button type="button" className="admin-button" onClick={() => openPath('/content')}>
          Back to content
        </button>
      }
    >
      {result ? <Templates stored={result.templates} /> : <Loading error={error} retry={retry} />}
    </Screen>
  );
}

function Templates({ stored }: { stored: ListedTemplate[] }) {
  const [templates, setTemplates] = useState(stored);
  const action = useAction();
  const start = ({ id, kind }: ListedTemplate) =>
    void action.run(async () => {
      openPath(itemPath(kind, await startFromTemplate(id)));
    });
  const remove = ({ id }: ListedTemplate) =>
    void action.run(async () => {
      await deleteTemplate(id);
      setTemplates((all) => all.filter((template) => template.id !== id));
      return 'Deleted.';
    });

  return (
    <>
      {action.error && (
        <p className="content-message is-problem" role="alert">
          {action.error}
        </p>
      )}
      <p className={action.notice ? 'content-message' : 'content-message is-empty'} role="status">
        {action.notice}
      </p>
      {!templates.length && <p className="content-quiet">No templates yet.</p>}
      <ul className="admin-stack">
        {templates.map((template) => (
          <li key={template.id}>
            <div className="admin-stack-row">
              <span>
                <strong>{template.name}</strong> {KINDS[template.kind].name}, saved {formatMoment(template.updatedAt)}
              </span>
              <button
                type="button"
                className="admin-button is-primary"
                aria-label={`Start from ${template.name}`}
                disabled={action.busy}
                onClick={() => start(template)}
              >
                Start from this
              </button>
              <DeleteButton
                kind="template"
                title={template.name}
                consequence="is deleted. Items that started from it stay as they are."
                disabled={action.busy}
                onDelete={() => remove(template)}
              />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
