// Emit the real outputs of the browser compiler, including multi-file pipelines.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {makeLibrary, goals, pool, compatible, compose, example, examples} from '../assets/recipes.js?v=42';
import {controls,compile} from '../assets/compiler.js?v=45';
import {recipeQuery,readBuild,readRecipe} from '../assets/state.js?v=46';
import {plan} from '../assets/run.js?v=45';
import {configName} from '../assets/config-names.js?v=39';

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
assert.ok(home.includes('<b>'+Object.keys(coverage.collections).length+'</b>Collections'));
const controlIds=Object.values(index.efe.controls);
assert.equal(controlIds.length,coverage.native.vla);
assert.deepEqual(controlIds.sort(),lib.filter(t=>t.kind==='env').map(t=>t.id).sort());
const ids=new Set(index.efe.rows.map(row=>row[1]));
for(const task of Object.keys(index.efe.controls)) assert.ok(ids.has(task),task);
for (const page of [home,details]) assert.doesNotMatch(page,/VLA tasks|[?&]vla=1/i);
assert.equal((home.match(/class="metrics">([\s\S]*?)<\/div>/)[1].match(/<a /g)||[]).length,2);
for(const [folder,files] of Object.entries(coverage.configs)) {
  const labels=files.map(file=>configName(folder.split('/').at(-1),file));
  assert.ok(labels.every(Boolean),folder);
  assert.equal(new Set(labels).size,files.length,folder);
}
assert.ok(home.includes('<b>'+Object.values(coverage.configs).flat().length+'</b>Run configs'));
const taskLinks=new Set();
for (const [i,key] of Object.keys(coverage.collections).entries()) {
  assert.ok(home.includes('href="coverage.html#'+key+'"'),key);
  assert.equal(index[key].rows.length,sizes[i]);
  assert.equal(sizes[i],coverage.collections[key].catalog.reduce((n,r)=>n+r[3],0));
  const grouped=new Map();
  for (const [env,,,path] of index[key].rows) {
    const url=new URL(index[key].base+path);
    assert.equal(url.protocol,'https:');
    taskLinks.add(url.href);
    grouped.set(env,(grouped.get(env) || 0)+1);
  }
  assert.deepEqual(grouped,new Map(coverage.collections[key].catalog.map(([name,,,n])=>[name,n])));
  const files=coverage.configs['recipes/experimental/'+key+'_baselines'];
  for (const file of ['rl.yaml','eval.yaml']) assert.ok(files.includes(file),key+'/'+file);
}
assert.equal(taskLinks.size,total);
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
      if (goal==='policy' && t.kind==='episodes') s.params.separate=true;
      for(const {key} of controls(s)) s.params[key]=key==='obs'?'arm_q, object_pose':'runs/custom/'+key;
      add(s);
    }
  }
  if (['model','eval'].includes(goal)) add(compose(goal,items.filter(t=>t.kind==='env')));
}
const custom=compose('policy',[lib.find(t=>t.id==='my-episodes')]);
add(custom);
custom.params.sim='unsafe\nROBORSI\nexit';
assert.equal(compile(custom),null);
const mixed=example(lib,'skyrl');
assert.ok(!mixed.choices.includes('coevolve'));
assert.equal(compatible('policy',mixed.tasks).length,0);
process.stdout.write(JSON.stringify(cases));
