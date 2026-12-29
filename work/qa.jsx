import React from 'react';
import { createRoot } from 'react-dom/client';
import SiteHeader from '../app/site-header';
import ProjectsView from '../app/projects/projects-view';
import AboutEditor from '../app/admin/about-editor';
import ProjectManager from '../app/admin/project-manager';
import '../app/globals.css';
import '../app/admin/cms.css';
const id = '11111111-1111-4111-8111-111111111111';
const sample = { id, title: 'Embedded systems laboratory', slug: 'qa-project', category: 'Embedded systems', description: 'An isolated preview of the existing project card, with engineering notes, hardware experiments and development logs.', cover_media_reference: '/fadi-gray-suit.jpg', cover_position_x:50,cover_position_y:50,tags:['C++','STM32','FreeRTOS'],status:'published',featured:true,sort_order:0,updated_at:'2026-11-18',project_version:'1.0',project_started_on:'2026-09-01',project_progress:65,project_repository:null,project_license:null,project_milestone:null,project_team:null,github_url:null,live_url:null };
const initialSections = [{id,about_id:1,label:'Education',heading:'Computer engineering',body:'Saved section body',media_reference:'/fadi-gray-suit.jpg',media_alt:'Portrait',media_position:'left',media_shape:'portrait',meta:'Engineer',sort_order:0,updated_at:'2026-11-18T00:00:00Z'}];
const about = { id:1,title:'ABOUT ME',intro:'Original saved introduction',body:'',sections:[],media_reference:null,updated_at:'2026-11-18T00:00:00Z' };
const mode = new URLSearchParams(location.search).get('mode') ?? 'projects';
// This isolated server has no Supabase client or credentials. All editor writes stay in memory.
window.fetch = async (input, init) => {
  const url = String(input), body = init?.body ? JSON.parse(init.body) : {};
  let result = {};
  if (url.includes('/api/admin/content')) result = {ok:true,record:{...about,intro:body.intro.trim(),updated_at:new Date().toISOString()},sections:body.sections.map((s,i)=>({...s,id:s.id.replace(/^new-/,''),label:s.label.trim(),heading:s.heading.trim(),body:s.body.trim(),sort_order:i,updated_at:new Date().toISOString()}))};
  else if (url.includes('/api/admin/project-devlogs')) result = {entries:[]};
  else if (init?.method === 'DELETE') result = {ok:true,id:body.id};
  else if (init?.method === 'POST') result = {ok:true,project:{...sample,id:body.id||crypto.randomUUID(),title:body.title.trim(),slug:body.slug,description:body.description,status:body.status,tags:body.tags}};
  else if (url.includes('/api/admin/projects')) result = {blocks:[]};
  else throw new Error(`Unexpected fixture request: ${url}`);
  return Response.json(result);
};
createRoot(document.getElementById('root')).render(<>
  <SiteHeader revealImmediately activeHref="/projects" />
  {mode === 'about-admin' ? <main className="admin-canvas"><section className="admin-workspace"><div className="admin-module-window admin-about-window"><AboutEditor about={about} sections={initialSections} /></div></section></main>
  : mode === 'project-admin' ? <main className="admin-canvas"><section className="admin-workspace"><ProjectManager initialProjects={[sample,{...sample,id:'22222222-2222-4222-8222-222222222222',title:'Second project'}]} /></section></main>
  : <ProjectsView projects={mode==='empty'?[]:mode==='single'?[sample]:[sample,{...sample,id:'22222222-2222-4222-8222-222222222222',title:'Technical notebook'}]} />}
</>);
