import fs from 'node:fs';
import postcss from 'postcss';
import assert from 'node:assert/strict';

const source=fs.readFileSync('work/globals-before-migration.css','utf8');
const root=postcss.parse(source);
const order=['tokens','base','auth','header','home','about','experience','journey','projects','news','contact','admin','motion'];
const sheets=Object.fromEntries(order.map(name=>[name,postcss.root()]));
function owner(selector){
  if(selector.startsWith(':root'))return 'tokens';
  const first=selector.match(/\.([\w-]+)/)?.[1]??'';
  if(/^(admin-|about-(admin|basic|settings)|journey-admin|project-(admin|rich-text|position-picker|cover-picker|block-collapse|block-body|delete|code-editor|code-fields|code-metadata|block-long-field|block-metadata-field))/.test(first))return 'admin';
  if(/^(login|auth|security)-/.test(first))return 'auth';
  if(/^(engineering-header|header-|brand-|nav-|mobile-|theme-|sun-|option-|home-icon)/.test(first))return 'header';
  if(/^(home-|hero-|life-|portrait-|role-|signal-|work-|systems-|intro(?:-|$)|falling-|cube-|corner(?:-|$)|blank-)/.test(first))return 'home';
  if(/^about-/.test(first))return 'about';
  if(/^experiences?-/.test(first))return 'experience';
  if(/^journey-|^content-pagination|^feedback-/.test(first))return 'journey';
  if(/^projects?-|^devlog-/.test(first))return 'projects';
  if(/^news-|^updates?-/.test(first))return 'news';
  if(/^contact-|^placeholder-/.test(first))return 'contact';
  return 'base';
}

// Distribute complete rules, splitting only comma-separated selector lists.
// Each selector retains its declarations, conditional ancestors and original order.
function distribute(node, ancestors=[]){
  if(node.type==='comment')return;
  if(node.type==='atrule'&&node.name.endsWith('keyframes')){sheets.motion.append(node.clone());return;}
  if(node.type==='atrule'&&node.nodes){for(const child of node.nodes)distribute(child,[...ancestors,node]);return;}
  if(node.type!=='rule')throw new Error(`Unhandled CSS node ${node.type}`);
  const groups=new Map();
  // Shared surface/frame definitions stay together as shared primitives.
  const shared=node.selectors.some(s=>s.includes('.engineering-surface'))||node.selector.includes('.about-frame,')||node.selector.includes('.about-frame >');
  for(const selector of node.selectors){const name=shared?'base':owner(selector);if(!groups.has(name))groups.set(name,[]);groups.get(name).push(selector);}
  for(const [name,selectors] of groups){
    let clone=node.clone({selector:selectors.join(',\n')});
    for(const ancestor of [...ancestors].reverse())clone=ancestor.clone({nodes:[clone]});
    sheets[name].append(clone);
  }
}
for(const node of root.nodes)distribute(node);

// Preserve the established late editor and feedback overrides in their feature files.
for(const [name,path] of [['admin','app/admin/cms.css'],['journey','app/journey/feedback.css']]){
  const extra=postcss.parse(fs.readFileSync(path,'utf8'));
  sheets[name].append(postcss.comment({text:`Feature-specific controls and content`}));
  sheets[name].append(extra.nodes);
}

// Remove earlier identical rules only: their identical later rule wins everywhere.
let removed=0;
for(const sheet of Object.values(sheets)){
  const seen=new Set();
  const rules=[];sheet.walkRules(rule=>{if(rule.parent.name?.endsWith('keyframes'))return;rules.push(rule)});
  for(const rule of rules.reverse()){
    let parent=rule.parent;const conditions=[];while(parent&&parent.type!=='root'){conditions.unshift(`${parent.name} ${parent.params}`);parent=parent.parent;}
    const key=JSON.stringify([conditions,rule.selectors,rule.nodes.filter(n=>n.type==='decl').map(n=>[n.prop,n.value,Boolean(n.important)])]);
    if(seen.has(key)){rule.remove();removed++;}else seen.add(key);
  }
  sheet.walkAtRules(at=>{if(at.nodes&&!at.nodes.length)at.remove()});
  // Adjacent equal media queries can be merged without changing their cascade.
  for(let i=1;i<sheet.nodes.length;i++){
    const prev=sheet.nodes[i-1],node=sheet.nodes[i];
    if(prev.type==='atrule'&&node.type==='atrule'&&prev.name==='media'&&node.name==='media'&&prev.params===node.params){prev.append(node.nodes);node.remove();i--;}
  }
}

function format(container,depth=0){
  container.raws.semicolon=true;
  container.raws.after=container.type==='root'?'\n':'\n'+'  '.repeat(Math.max(0,depth-1));
  for(const [index,node] of container.nodes.entries()){
    node.raws.before=(container.type==='root'?(index?'\n\n':''):'\n')+'  '.repeat(depth);
    if(node.type==='decl'){node.raws.between=': ';delete node.raws.value;}
    if(node.type==='rule'||node.type==='atrule'){
      node.raws.between=' ';
      if(node.type==='rule')node.selector=node.selectors.join(',\n'+'  '.repeat(depth));
      if(node.nodes)format(node,depth+1);
    }
  }
}

// Inventory proves no selectors, declarations, conditions or keyframes were lost.
function inventory(tree){
  const result=new Set();
  tree.walkDecls(decl=>{
    const rule=decl.parent;
    const path=[];let parent=rule.parent;
    while(parent&&parent.type!=='root'){path.unshift(`${parent.name} ${parent.params}`);parent=parent.parent;}
    for(const selector of rule.selectors??[rule.name])result.add(JSON.stringify([path,selector,decl.prop,decl.value,Boolean(decl.important)]));
  });return result;
}
const combined=postcss.root();for(const sheet of Object.values(sheets))combined.append(sheet.clone().nodes);
const original=inventory(root),migrated=inventory(combined);
assert.deepEqual([...original].filter(x=>!migrated.has(x)),[]);

fs.mkdirSync('app/styles',{recursive:true});
for(const name of order){
  const sheet=sheets[name];
  sheet.prepend(postcss.comment({text:name==='motion'?'Shared animation keyframes. Motion preferences remain with their feature rules.':`${name[0].toUpperCase()+name.slice(1)} styles. Responsive rules follow their owning selector families in cascade order.`}));
  format(sheet);
  fs.writeFileSync(`app/styles/${name}.css`,sheet.toString());
}
// Write the aggregator only after every complete destination exists.
fs.writeFileSync('app/globals.css',`/* Global entry point. Feature files preserve selector and responsive cascade order.\n * See styles/README.md before changing import order. */\n${order.map(name=>`@import './styles/${name}.css';`).join('\n')}\n`);
for(const path of ['app/admin/content-manager.tsx','app/journey/page.tsx','app/journey/entry-feedback.tsx']){
  const input=fs.readFileSync(path,'utf8');fs.writeFileSync(path,input.replace(/^import '\.\/(cms|feedback)\.css';\r?\n/gm,''));
}
// Old route entry points have no remaining imports; their complete rules are above.
fs.unlinkSync('app/admin/cms.css');fs.unlinkSync('app/journey/feedback.css');
fs.writeFileSync('work/css-migration-inventory.json',JSON.stringify({originalDeclarations:original.size,migratedDeclarations:migrated.size,exactDuplicateRulesRemoved:removed,files:order},null,2));
console.log({originalDeclarations:original.size,migratedDeclarations:migrated.size,exactDuplicateRulesRemoved:removed,files:order});
