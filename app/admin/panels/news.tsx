'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { adminRequest, uploadMedia } from '../admin-request';
import DeleteButton from '../components/delete-button';
import SaveBar from '../components/save-bar';
import { formatDate } from '../format-date';
import { confirmDiscard, useUnsavedChanges } from '../unsaved-changes';
import { useAction } from '../use-action';

export type NewsRecord = { id:string; slug:string; title:string; body:string; media_reference:string|null; media_alt:string|null; published_at:string; created_at:string; updated_at:string };

type NewsFormState = { title:string; slug:string; body:string; mediaMode:'none'|'image'; mediaReference:string; mediaAlt:string };

const EMPTY_NEWS: NewsFormState = { title:'', slug:'', body:'', mediaMode:'none', mediaReference:'', mediaAlt:'' };

function newsToForm(record: NewsRecord): NewsFormState {
  return { title:record.title, slug:record.slug, body:record.body, mediaMode:record.media_reference?'image':'none', mediaReference:record.media_reference ?? '', mediaAlt:record.media_alt ?? '' };
}

export default function NewsManager({ news }: { news: NewsRecord[] }) {
  const router = useRouter();
  const [records, setRecords] = useState(news);
  const [selectedId, setSelectedId] = useState<string | null>(news[0]?.id ?? null);
  const [form, setForm] = useState<NewsFormState>(news[0] ? newsToForm(news[0]) : EMPTY_NEWS);
  const [savedForm, setSavedForm] = useState<NewsFormState>(news[0] ? newsToForm(news[0]) : EMPTY_NEWS);
  const action = useAction();
  const dirty = (Object.keys(form) as Array<keyof NewsFormState>).some((key) => form[key] !== savedForm[key]);
  useUnsavedChanges(dirty);

  const show = (record: NewsRecord | null) => {
    const next = record ? newsToForm(record) : EMPTY_NEWS;
    setSelectedId(record?.id ?? null);
    setForm(next);
    setSavedForm(next);
  };
  const open = (record: NewsRecord | null) => {
    if ((record && record.id === selectedId) || !confirmDiscard(dirty)) return;
    show(record);
    action.clear();
  };
  const update = <K extends keyof NewsFormState>(key: K, value: NewsFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    action.clear();
  };
  const setMediaMode = (mediaMode: NewsFormState['mediaMode']) => setForm((current) => mediaMode === 'none'
    ? { ...current, mediaMode, mediaReference: '', mediaAlt: '' }
    : { ...current, mediaMode });

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    await action.run(async () => {
      const mediaReference = await uploadMedia(file);
      setForm((current) => ({ ...current, mediaReference }));
      return 'Image uploaded. Save the post to keep it.';
    });
    input.value = '';
  };

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void action.run(async () => {
      const { post } = await adminRequest<{ post: NewsRecord }>('/api/admin/news', 'The news post was not saved.', { body: { id: selectedId, ...form }, expects: 'post' });
      setRecords((current) => current.some((item) => item.id === post.id)
        ? current.map((item) => item.id === post.id ? post : item)
        : [post, ...current]);
      show(post);
      router.refresh();
      return 'News post saved. Visitors see this version.';
    });
  };

  const remove = () => action.run(async () => {
    await adminRequest('/api/admin/news', 'The news post was not deleted.', { method: 'DELETE', body: { id: selectedId, confirmTitle: savedForm.title } });
    const remaining = records.filter((record) => record.id !== selectedId);
    setRecords(remaining);
    show(remaining[0] ?? null);
    router.refresh();
    return 'News post deleted.';
  });

  return <div className="admin-module-window admin-news-window"><div className="admin-module-heading"><div><span>News module / 02</span><h2>Post News</h2></div><strong>{String(records.length).padStart(2,'0')}</strong></div><div className="admin-news-manager" inert={action.busy}><aside><button type="button" className="admin-news-new" onClick={()=>open(null)}>+ New post</button>{records.map(record=><button type="button" className={selectedId===record.id?'is-active':''} onClick={()=>open(record)} key={record.id}><strong>{record.title}</strong><span>{formatDate(record.published_at)}</span></button>)}</aside><form onSubmit={save}><div className="admin-news-form-heading"><span>{selectedId?'Edit post':'New post'}</span><a href={selectedId?`/news/${form.slug}`:'#'} target="_blank" rel="noreferrer" aria-disabled={!selectedId}>Preview ↗</a></div><label><span>Title</span><input required maxLength={180} value={form.title} onChange={event=>update('title',event.target.value)} /></label><label><span>URL slug</span><input required maxLength={120} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={form.slug} onChange={event=>update('slug',event.target.value.toLowerCase().replace(/[^a-z0-9-]/g,'').replace(/--+/g,'-'))} /></label><label><span>Body</span><textarea rows={8} maxLength={12000} value={form.body} onChange={event=>update('body',event.target.value)} /></label><fieldset className="admin-news-media"><legend>Media</legend><div className="admin-news-media-choice"><button type="button" className={form.mediaMode==='none'?'is-active':''} onClick={()=>setMediaMode('none')}>No media</button><button type="button" className={form.mediaMode==='image'?'is-active':''} onClick={()=>setMediaMode('image')}>Image</button></div>{form.mediaMode==='image'&&<>{form.mediaReference&&<img src={form.mediaReference} alt={form.mediaAlt} />}<label className="admin-upload-button">{form.mediaReference?'Replace image':'Upload image'}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={upload} /></label>{form.mediaReference&&<button type="button" className="admin-profile-reset" onClick={()=>setMediaMode('none')}>Remove image</button>}<label><span>Image alt text</span><input maxLength={300} value={form.mediaAlt} onChange={event=>update('mediaAlt',event.target.value)} /></label></>}</fieldset><SaveBar action={action} dirty={dirty} label={selectedId?'Save changes':'Post News'} onReset={()=>{setForm(savedForm);action.clear();}}>{selectedId&&<DeleteButton kind="post" title={savedForm.title} consequence="will disappear from the site. This can’t be undone." onDelete={()=>void remove()} />}</SaveBar></form></div></div>;
}
