from pathlib import Path
p=Path('app/projects/page.tsx');s=p.read_text(encoding='utf-8')
s=s.replace("import CircuitDivider from '../circuit-divider';", "import ProjectsView from './projects-view';")
s=s.replace('const {data}=', 'const {data,error}=')
start=s.index('  return <')
s=s[:start]+'''  return <><SiteHeader revealImmediately activeHref="/projects"/><ProjectsView projects={projects} unavailable={Boolean(error)} /></>;
}
'''
p.write_text(s,encoding='utf-8')
# Preserve each detail page's article sizing within the shared page-level surface.
for p in [Path('app/projects/[slug]/page.tsx'), Path('app/projects/[slug]/devlog/page.tsx'), Path('app/projects/[slug]/devlog/[entrySlug]/page.tsx'), Path('app/news/[slug]/page.tsx')]:
 s=p.read_text(encoding='utf-8').replace('<main className="project-page">','<div className="engineering-surface"><main className="project-page">').replace('<main className="news-detail">','<div className="engineering-surface"><main className="news-detail">').replace('</main></>', '</main></div></>')
 p.write_text(s,encoding='utf-8')
p=Path('app/globals.css');s=p.read_text(encoding='utf-8')
grid='''  background:
    linear-gradient(color-mix(in srgb, var(--panel-border) 14%, transparent) 1px, transparent 1px),
    linear-gradient(90deg, color-mix(in srgb, var(--panel-border) 14%, transparent) 1px, transparent 1px),
    var(--hero-surface);
  background-size: 3rem 3rem;'''
s=s.replace(grid, '  background: var(--engineering-background);\n  background-size: 3rem 3rem;')
# Define theme-dependent grid variables on the surface, so theme changes are resolved there.
shared='''
.about-canvas,
.journey-canvas,
.projects-canvas,
.engineering-surface,
.contact-canvas {
  --engineering-background:
    linear-gradient(color-mix(in srgb, var(--panel-border) 14%, transparent) 1px, transparent 1px),
    linear-gradient(90deg, color-mix(in srgb, var(--panel-border) 14%, transparent) 1px, transparent 1px),
    var(--hero-surface);
}

.engineering-surface {
  min-height: 100svh;
  background: var(--engineering-background);
  background-size: 3rem 3rem;
}

'''
s=s.replace('.about-canvas {', shared+'.about-canvas {',1)
s=s.replace('.about-intro > p:last-child {\n  max-width: 38rem;', '.about-intro > p:last-child {\n  max-width: 56rem;')
s=s.replace('.about-frame {', '.about-frame,\n.projects-frame {',1).replace('.about-frame > .circuit-divider-page {', '.about-frame > .circuit-divider-page,\n.projects-frame > .circuit-divider-page {',1)
start=s.index('.journey-frame {');end=s.index('\n}',start)
s=s[:start]+s[start:end].replace('  background: var(--hero-surface);','  background: transparent;')+s[end:]
s=s.replace('.projects-canvas,.project-page { width:min(94vw,86rem); margin:0 auto; padding:clamp(4rem,8vw,7rem) 0; color:var(--ink); }', '''.projects-canvas {
  min-height: 100svh;
  padding: 5.25rem clamp(1.25rem, 6vw, 7rem) 4rem;
  background: var(--engineering-background);
  background-size: 3rem 3rem;
  color: var(--ink);
}
.projects-frame { padding-bottom: clamp(2rem, 4vw, 3.5rem); }
.project-page { margin:0 auto; padding:clamp(7rem,10vw,9rem) 0 4rem; color:var(--ink); }''')
s=s.replace('margin-bottom:clamp(2rem,5vw,4rem); }.projects-heading', 'margin:clamp(2rem,4vw,3.5rem) 0 clamp(2rem,4vw,3rem); }.projects-heading')
s=s.replace('.projects-grid { display:grid;', '.projects-grid { margin-top:clamp(2rem,4vw,3rem); display:grid;')
s=s.replace('.projects-empty { color:var(--muted-ink); }', '''.projects-empty {
  grid-column: 1 / -1;
  display: grid;
  justify-items: start;
  gap: 1.2rem;
  padding: clamp(1.5rem, 5vw, 4rem);
  border: 1px solid var(--panel-border);
  border-top: 2px solid var(--current);
  background: color-mix(in srgb, var(--hero-surface-alt) 75%, transparent);
}
.projects-empty-index {
  color: var(--current);
  font: 800 0.73rem/1.4 Consolas, 'Courier New', monospace;
  letter-spacing: 0.1em;
}
.projects-empty h2 { margin: 0; font-size: clamp(1.5rem, 2.4vw, 2.25rem); letter-spacing: -0.04em; }
.projects-empty p { max-width: 42rem; margin: 0; color: var(--muted-ink); line-height: 1.7; }
.projects-empty a { color: var(--current); font: 800 0.75rem/1.5 Consolas, 'Courier New', monospace; text-underline-offset: 0.3em; }
.projects-empty a:focus-visible, .project-card a:focus-visible { outline: 2px solid var(--current); outline-offset: 4px; }
.project-card h2, .project-header h1 { overflow-wrap: anywhere; }''')
s=s.replace('.project-card:only-child', '.project-card:only-child:has(> img)')
s=s.replace('.projects-canvas,.project-page{width:min(94vw,58rem);padding:4rem 0}', '.projects-canvas{padding-top:4rem}.project-page{width:min(94vw,58rem);padding:6rem 0 4rem}')
s=s.replace('.contact-canvas { padding-top:', '.contact-canvas { background:var(--engineering-background); background-size:3rem 3rem; padding-top:')
p.write_text(s,encoding='utf-8')
