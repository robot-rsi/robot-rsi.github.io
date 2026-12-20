// Emit the real outputs of the browser compiler, including multi-file pipelines.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {makeLibrary, goals, pool, compatible, compose, example, examples} from '../assets/recipes.js?v=33';
import {controls,compile} from '../assets/compiler.js?v=33';
import {recipeQuery,readRecipe} from '../assets/state.js?v=33';
import {plan} from '../assets/run.js?v=33';

const lib=makeLibrary(JSON.parse(readFileSync(new URL('../data/environments.json',import.meta.url))));
globalThis.document={querySelector:()=>({textContent:'git clone git@github.com:williamzhangNU/robo_rsi.git\ncd robo_rsi'})};
const memory=new Map();
globalThis.sessionStorage={getItem:key=>memory.get(key),setItem:(key,value)=>memory.set(key,value)};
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
