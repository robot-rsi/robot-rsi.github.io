// Emit the real outputs of the browser compiler, including multi-file pipelines.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {makeLibrary, goals, pool, compatible, compose, example, examples} from '../assets/recipes.js?v=55';
import {compile} from '../assets/compiler.js?v=55';
import {recipeQuery,readBuild,readRecipe} from '../assets/state.js?v=55';
import {plan} from '../assets/run.js?v=55';
import {configName} from '../assets/config-names.js?v=51';

const lib=makeLibrary(JSON.parse(readFileSync(new URL('../data/environments.json',import.meta.url))));
globalThis.document={querySelector:()=>({textContent:'git clone git@github.com:williamzhangNU/robo_rsi.git\ncd robo_rsi'})};
const memory=new Map();
globalThis.sessionStorage={getItem:key=>memory.get(key),setItem:(key,value)=>memory.set(key,value)};
// A stale link can silently open the default example. Check the requested selections too.
const home=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const details=readFileSync(new URL('../coverage.html',import.meta.url),'utf8');
const support=details.split('<div id="capabilities">')[1].split('</section>')[0];
const coverage=JSON.parse(readFileSync(new URL('../data/coverage.json',import.meta.url)));
const index=JSON.parse(readFileSync(new URL('../data/task-index.json',import.meta.url)));
const sizes=Array.from(home.matchAll(/data-size="(\d+)"/g),match=>Number(match[1]));
const total=sizes.reduce((a,b)=>a+b,0);
assert.equal(total,Number(home.match(/id="catalog-count">([\d,]+)/)[1].replaceAll(',','')));
assert.ok(home.includes('id="hero-task-count">'+total.toLocaleString('en-US')+' tasks'));
assert.ok(home.includes('<b>'+Object.keys(coverage.library).length+'</b>Collections'));
const controlIds=Object.values(index.efe.controls);
assert.equal(controlIds.length,coverage.native.vla);
assert.deepEqual(controlIds.sort(),lib.filter(t=>t.kind==='env').map(t=>t.id).sort());
const ids=new Set(index.efe.rows.map(row=>row[1]));
for(const task of Object.keys(index.efe.controls)) assert.ok(ids.has(task),task);
for (const page of [home,details]) assert.doesNotMatch(page,/VLA tasks|[?&]vla=1/i);
assert.equal((home.match(/class="metrics">([\s\S]*?)<\/div>/)[1].match(/<a /g)||[]).length,2);
assert.match(coverage.configRevision,/^[0-9a-f]{40}$/);
assert.ok(coverage.configs['recipes/fastrua'].some(f=>f.startsWith('stage3_rl_')));
for(const [folder,files] of Object.entries(coverage.configs)) {
  assert.ok(files.every(f=>!f.startsWith('profile.')),folder);
  const labels=files.map(file=>configName(folder.split('/').at(-1),file));
  assert.ok(labels.every(Boolean),folder);
  assert.equal(new Set(labels).size,files.length,folder);
}
assert.ok(home.includes('<b>'+Object.values(coverage.configs).flat().length+'</b>Run configs'));
const taskLinks=new Set();
for (const [i,key] of Object.keys(coverage.library).entries()) {
  assert.ok(home.includes('href="coverage.html#'+key+'"'),key);
  assert.equal(sizes[i],coverage.library[key].rows.reduce((n,row)=>n+row[1],0));
}
for (const key of Object.keys(coverage.collections)) {
  const info=coverage.collections[key];
  const selected=new Set(index[key].included);
  assert.equal(info.directories,info.splits.reduce((sum,n)=>sum+n,0));
  assert.equal(index[key].rows.length,info.catalog.reduce((n,r)=>n+r[3],0));
  const grouped=new Map();
  const defaults=new Map();
  for (const [env,id,setting,path] of index[key].rows) {
    const url=new URL(index[key].base+path);
    assert.equal(url.protocol,'https:');
    grouped.set(env,(grouped.get(env) || 0)+1);
    if (index[key].included && !selected.has(id)) continue;
    defaults.set(env,(defaults.get(env) || 0)+1);
    taskLinks.add(key==='openrua'?url.href+' '+setting:url.href);
  }
  assert.deepEqual(grouped,new Map(info.catalog.map(([name,,,n])=>[name,n])));
  assert.deepEqual(defaults,new Map(info.rows.map(row=>[row[0],row.at(-1)])));
  const files=coverage.configs['recipes/experimental/'+key+'_baselines'];
  for (const file of ['rl.yaml','eval.yaml']) assert.ok(files.includes(file),key+'/'+file);
}
assert.equal(taskLinks.size,Object.values(coverage.collections).reduce((sum,c)=>sum+c.directories,0));
const folders=JSON.parse(readFileSync(new URL('../data/robouniverse.json',import.meta.url)));
const casesById=new Set(Object.values(folders).flat());
const ports=index.efe_rl.rows.filter(row=>row[0]===coverage.universe.name);
assert.equal(casesById.size,coverage.universe.rows.reduce((n,r)=>n+r[2],0));
assert.equal(ports.length,coverage.universe.rows.reduce((n,r)=>n+r[1],0));
assert.ok(ports.every(row=>casesById.has(row[1])));
const merged=new Set();
for (const id of casesById) merged.add('universe/'+id);
for (const [key,group] of Object.entries(index)) {
  for (const [,id,setting,path] of group.rows) {
    const alias=group.aliases?.[path];
    if (alias) {
      assert.ok(merged.has(alias.join('/')),path);
      continue;
    }
    const identity=key+'/'+(key==='efe'?id:path)+(key==='openrua'?' '+setting:'');
    assert.ok(!merged.has(identity),identity);
    merged.add(identity);
  }
}
assert.equal(merged.size,total);
for (const [,href] of support.matchAll(/href="((?:builder\.html|#tasks)\?[^"]+)"/g)) {
  const url=new URL(href.replaceAll('&amp;','&'),'https://example.test/');
  if (url.hash) {
    const filter=new URLSearchParams(url.hash.split('?')[1]);
    if (filter.get('env')) assert.ok(lib.some(t=>t.suite===filter.get('env')),href);
    if (filter.get('source')) assert.ok(index[filter.get('source')],href);
    continue;
  }
  const params=url.searchParams;
  globalThis.location=url;
  const selection=readBuild(lib);
  if (params.has('track')) {
    assert.equal(selection.blocks.track,params.get('track'),href);
    assert.equal(selection.blocks.data,params.get('data'),href);
  }
  const preset=params.get('framework');
  if (preset) assert.equal(selection.method,examples[preset][1],href);
  for (const field of ['method','goal']) if (params.has(field)) assert.equal(selection[field],params.get(field),href);
  const id=params.get('tasks');
  if (id==='perturb') assert.equal(selection.method,'perturb',href);
  else if (id) assert.equal(selection.tasks[0].id,id,href);
  assert.ok(compile(selection),href);
}
const cases=[];
function add(s) {
  const result=compile(s);
  const url=recipeQuery(s);
  assert.ok(result && !url.includes('runs%2Fcustom'),url);
  globalThis.location={search:'?'+url};
  assert.deepEqual(compile(readRecipe(lib)),result,url);
  const p=plan(s);
  cases.push({label:[s.tasks[0].id,s.method,s.model],...result,
    setup:[p.install,p.build,...p.commands,p.serve,p.connect].filter(Boolean)});
}
for(const key of Object.keys(examples)) add(example(lib,key));
for(const goal of Object.keys(goals)) {
  const items=pool(lib,goal);
  const covered=new Set();
  for(const t of items) for(const method of compatible(goal,[t])) {
    const key=(t.suite||t.id)+method;
    if(covered.has(key)) continue;
    covered.add(key);
    for(const model of compose(goal,[t],{method}).models) {
      const s=compose(goal,[t],{model,method});
      s.counts.forEach(c=>c[1]=7);
      add(s);
    }
  }
  if (['model','eval'].includes(goal)) add(compose(goal,items.filter(t=>t.kind==='env')));
}
assert.ok(!lib.some(t=>t.source==='own'));
for (const row of cases) for (const f of row.files) assert.doesNotMatch(f.yaml,/^ *(?:file|use|extends):|runs\/my-/m);
const mixed=example(lib,'skyrl');
assert.ok(!mixed.choices.includes('coevolve'));
assert.equal(compatible('policy',mixed.tasks).length,0);
process.stdout.write(JSON.stringify(cases));
