import fs from 'node:fs';
import postcss from 'postcss';
const source=fs.readFileSync('app/globals.css','utf8');
fs.writeFileSync('work/globals-before-migration.css',source);
const root=postcss.parse(source);
const prefixes=new Map();
root.walkRules(rule=>{if(rule.parent.type==='atrule'&&rule.parent.name.endsWith('keyframes'))return;for(const selector of rule.selectors){const c=selector.match(/\.([\w-]+)/)?.[1]??selector;const prefix=c.split('-')[0];if(!prefixes.has(prefix))prefixes.set(prefix,new Set());prefixes.get(prefix).add(c);}});
for(const [prefix,items] of prefixes)console.log(prefix,items.size,[...items].join(', '));
console.log('KEYFRAMES',root.nodes.filter(n=>n.type==='atrule'&&n.name.endsWith('keyframes')).map(n=>n.params));
