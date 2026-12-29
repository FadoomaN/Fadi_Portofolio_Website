from pathlib import Path

p = Path('app/api/admin/content/route.ts')
s = p.read_text(encoding='utf-8')
s = s.replace("import { createServerSupabaseClient } from '@/lib/supabase/server';", "import { authorizeAdmin, sameOrigin } from '@/lib/admin-auth';\nimport { prepareAboutSections } from '@/lib/about';\nimport { readJsonObject } from '@/lib/http';")
start = s.index('async function authorized()')
end = s.index('export async function POST', start)
s = s[:start] + s[end:]
s = s.replace('const auth = await authorized();', "if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });\n  const auth = await authorizeAdmin();")
s = s.replace('body = await request.json();', 'body = await readJsonObject(request);')
start = s.index("  if (kind === 'about') {")
end = s.index("  if (kind === 'contact')", start)
s = s[:start] + '''  if (kind === 'about') {
    const intro = text(body.intro);
    if (typeof body.intro !== 'string' || intro.length > 20000) {
      return NextResponse.json({ error: 'Use an introduction of up to 20,000 characters.' }, { status: 400 });
    }
    let sections;
    try {
      sections = body.sections === undefined ? null : prepareAboutSections(body.sections);
    } catch (reason) {
      return NextResponse.json({ error: reason instanceof Error ? reason.message : 'Invalid About sections.' }, { status: 400 });
    }
    const { data, error } = await auth.supabase.rpc('save_about', { p_intro: intro, p_sections: sections });
    if (error || !data?.record || !Array.isArray(data.sections)) {
      return NextResponse.json({ error: 'About could not be saved. Your edits are still here.' }, { status: 503 });
    }
    revalidatePath('/about');
    revalidatePath('/admin');
    return NextResponse.json({ ok: true, record: data.record, sections: data.sections }, { headers: { 'Cache-Control': 'private, no-store' } });
  }

''' + s[end:]
s = s.replace("return NextResponse.json({ ok: true, record: data });\n  }\n\n  if (!['thread'", "revalidatePath('/about');\n    revalidatePath('/admin');\n    return NextResponse.json({ ok: true, record: data });\n  }\n\n  if (!['thread'")
s = s.replace("  return NextResponse.json({ ok: true });\n}", "  if (kind === 'about-section') { revalidatePath('/about'); revalidatePath('/admin'); }\n  return NextResponse.json({ ok: true });\n}")
p.write_text(s, encoding='utf-8')

p = Path('app/admin/admin-workspace.tsx')
s = p.read_text(encoding='utf-8')
start=s.index('type AboutRecord =')
end=s.index('type PublicContactRecord', start)
s = s[:start] + s[end:]
s = s.replace("import SecurityCenter from './security-center';", "import SecurityCenter from './security-center';\nimport AboutBasicsEditor from './about-editor';\nimport type { AboutRecord, AboutSectionRecord } from '@/lib/about';")
start = s.index('function AboutEditor(')
end = s.index('function ContactEditor(', start)
editor = s[s.index('function AboutBasicsEditor(', start):end]
s = s[:start] + s[end:]
p.write_text(s, encoding='utf-8')

start = editor.index('  const [intro,')
end = editor.index('  const createSection', start)
editor = editor[:start] + '''  const router = useRouter();
  const initial = { intro: about?.intro ?? '', sections, updatedAt: about?.updated_at ?? '' };
  const [state, dispatch] = useReducer(aboutEditorReducer, { current: initial, saved: initial });
  const { intro, sections: records } = state.current;
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const dirty = aboutIsDirty(state);

  useEffect(() => {
    dispatch({ type: 'received', snapshot: { intro: about?.intro ?? '', sections, updatedAt: about?.updated_at ?? '' } });
  }, [about, sections]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('admin-dirty', { detail: dirty }));
    const prevent = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', prevent);
    return () => {
      window.removeEventListener('beforeunload', prevent);
      window.dispatchEvent(new CustomEvent('admin-dirty', { detail: false }));
    };
  }, [dirty]);

  const edit = (current: typeof state.current) => {
    if (lock.current) return;
    dispatch({ type: 'edit', current });
    setNotice('');
    setError('');
  };
  const setRecords = (change: (current: AboutSectionRecord[]) => AboutSectionRecord[]) => {
    edit({ ...state.current, sections: change(records) });
  };
  const updateSection = (id: string, key: keyof AboutSectionRecord, value: string | number) => {
    setRecords((current) => current.map((section) => section.id === id ? { ...section, [key]: value } : section));
  };

  const saveAbout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (lock.current || !dirty) return;
    if (records.some((section) => !section.label.trim() || !section.heading.trim())) {
      setError('Every section needs a label and heading.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/content', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'about', intro, sections: records }),
      });
      const result = await response.json() as { error?: string; record?: AboutRecord; sections?: AboutSectionRecord[] };
      if (!response.ok || !result.record || !Array.isArray(result.sections)) {
        throw new Error(result.error ?? 'About could not be saved. Your edits are still here.');
      }
      dispatch({ type: 'saved', snapshot: { intro: result.record.intro, sections: result.sections, updatedAt: result.record.updated_at } });
      setExpandedId((current) => current?.startsWith('new-') ? current.slice(4) : current);
      setNotice('About saved. Public page updated.');
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'About could not be saved. Your edits are still here.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

''' + editor[end:]
start = editor.index('  const uploadSectionImage')
end = editor.index('  return (',start)
editor=editor[:start]+'''  const uploadSectionImage = async (id: string, file: File) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const reference = await uploadMedia(file);
      dispatch({ type: 'edit', current: { ...state.current, sections: records.map(section => section.id === id ? { ...section, media_reference: reference } : section) } });
      setNotice('Image uploaded. Save About to publish it.');
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'The image could not be uploaded.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

''' + editor[end:]
editor=editor.replace('<div className="about-basics-editor">','<fieldset className="about-basics-editor admin-editor-fieldset" disabled={busy} aria-busy={busy}>').replace('    </div>\n  );\n}', '    </fieldset>\n  );\n}')
editor=editor.replace('onChange={(event) => setIntro(event.target.value)}', "maxLength={20000} onChange={(event) => edit({ ...state.current, intro: event.target.value })}")
editor=editor.replace("setIntro(savedIntro); setRecords(savedRecords);", "dispatch({ type: 'reset' });")
editor=editor.replace("{!error && !notice && <small>{dirty ? 'Unsaved changes' : 'No unsaved changes'}</small>}", "<small>{dirty ? 'Unsaved changes' : 'No unsaved changes'}</small>")
editor=editor.replace('<span>Save About</span>', "<span>{busy ? 'Saving…' : 'Save About'}</span>")
prefix=''' 'use client';

import { useEffect, useReducer, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { aboutEditorReducer, aboutIsDirty, type AboutRecord, type AboutSectionRecord } from '@/lib/about';

async function uploadMedia(file: File) {
  const payload = new FormData();
  payload.set('file', file);
  const response = await fetch('/api/admin/media', { method: 'POST', body: payload });
  const result = await response.json() as { url?: string; error?: string };
  if (!response.ok || !result.url) throw new Error(result.error ?? 'The image could not be uploaded.');
  return result.url;
}

'''.lstrip()
Path('app/admin/about-editor.tsx').write_text(prefix + editor.replace('function AboutBasicsEditor', 'export default function AboutBasicsEditor'),encoding='utf-8')
