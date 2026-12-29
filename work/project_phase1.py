from pathlib import Path
p=Path('app/admin/project-manager.tsx')
s=p.read_text(encoding='utf-8').replace('DragEvent, useState', 'DragEvent, useRef, useState')
s=s.replace('  const normalize = (blocks:', '''  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const lock = useRef(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(savedForm);
  const normalize = (blocks:''',1)
start=s.index('  const loadLogs =')
end=s.index('  const create =',start)
s=s[:start]+'''  const loadProject = async (p: Project) => {
    setSelected(p);
    setForm(toForm(p));
    setSavedForm(toForm(p));
    setLogs([]);
    setError("");
    setNotice("");
    setDeleteOpen(false);
    setDeleteConfirmation("");
    setCollapsed(new Set());
    setEditingLog(null);
    const [response, logResponse] = await Promise.all([
      fetch(`/api/admin/projects?id=${p.id}`),
      fetch(`/api/admin/project-devlogs?projectId=${p.id}`),
    ]);
    const result = await response.json();
    const logResult = await logResponse.json();
    if (!response.ok || !logResponse.ok) throw new Error(result.error ?? logResult.error ?? "Project could not be loaded. Reopen it before editing.");
    const next = toForm(p, result.blocks);
    setForm(next);
    setSavedForm(next);
    setLogs(logResult.entries ?? []);
  };
  const open = async (p: Project) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try { await loadProject(p); }
    catch (reason) {
      setSelected(null);
      setError(reason instanceof Error ? reason.message : "Project could not be loaded.");
    } finally { lock.current = false; setBusy(false); }
  };
''' + s[end:]
s=s.replace('  const create = () => {', '  const create = () => {\n    setDeleteOpen(false);\n    setDeleteConfirmation("");')
start=s.index('  const save = async')
end=s.index('  const saveLog =',start)
old=s[start:end]
old=old.replace('    const issues =', '    if (lock.current) return;\n    const issues =',1)
old=old.replace('    const r = await fetch', '    lock.current = true;\n    setBusy(true);\n    try {\n    const r = await fetch',1)
old=old.replace('    setSavedForm({ ...form, status });', '    const next = toForm(saved, normalize(form.blocks));\n    setForm(next);\n    setSavedForm(next);\n    setDeleteOpen(false);\n    setDeleteConfirmation("");')
old=old.replace('    router.refresh();\n  };', '''    router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Project could not be saved.");
    } finally { lock.current = false; setBusy(false); }
  };''')
s=s[:start]+old+'''  const deleteProject = async () => {
    if (lock.current || !selected?.id || !deleteOpen || deleteConfirmation !== selected.title) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch('/api/admin/projects', {
        method: 'DELETE', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selected.id, confirmTitle: deleteConfirmation }),
      });
      const result = await response.json() as { error?: string; id?: string };
      if (!response.ok || result.id !== selected.id) throw new Error(result.error ?? 'Project could not be deleted.');
      const remaining = projects.filter(project => project.id !== selected.id);
      setProjects(remaining);
      create();
      if (remaining[0]) {
        try { await loadProject(remaining[0]); }
        catch { create(); setError('The next project could not be loaded. Reopen it from Projects.'); }
      }
      setNotice('Project deleted, including its development logs.');
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Project could not be deleted.');
    } finally { lock.current = false; setBusy(false); }
  };
''' + s[end:]
# The native disabled fieldset also blocks inputs, uploads and log actions during a delete.
s=s.replace('<div className="project-admin">', '<fieldset className="project-admin admin-editor-fieldset" disabled={busy} aria-busy={busy}>')
s=s.replace('      </div>\n    </div>\n  );\n}', '      </fieldset>\n    </div>\n  );\n}')
s=s.replace('            <div className="project-admin-projects">','            <p role="alert">{error}</p>\n            <div className="project-admin-projects">')
marker='            <div className="project-admin-save">'
confirmation='''            {selected.id && <section className="project-admin-danger" aria-labelledby="project-delete-title">
              <h3 id="project-delete-title">Delete Project</h3>
              {!deleteOpen ? <button type="button" className="project-delete" onClick={() => { setDeleteOpen(true); setDeleteConfirmation(''); }}>Delete Project</button> : <>
                <p id="project-delete-description">Permanently delete <strong>{selected.title}</strong>, its content blocks and all development logs. This cannot be undone.{dirty ? ' Unsaved edits will also be discarded.' : ''}</p>
                <label>Type the saved project title to confirm
                  <input autoFocus autoComplete="off" aria-describedby="project-delete-description" value={deleteConfirmation} onChange={event => setDeleteConfirmation(event.target.value)} />
                </label>
                <div className="project-admin-danger-actions">
                  <button type="button" onClick={() => { setDeleteOpen(false); setDeleteConfirmation(''); }}>Cancel</button>
                  <button type="button" className="project-delete" disabled={deleteConfirmation !== selected.title} onClick={() => void deleteProject()}>Permanently delete project</button>
                </div>
              </>}
            </section>}
'''
s=s.replace(marker,confirmation+marker)
p.write_text(s,encoding='utf-8')
