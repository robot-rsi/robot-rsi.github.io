import {assemble,fromSource,tracks,defaults} from './blocks.js?v=55';
import {goals,methods,examples,example,compose,forGoal,compatible} from './recipes.js?v=55';
import {controls} from './compiler.js?v=55';

function load(key) { try {return sessionStorage.getItem(key);} catch {return null;} }
function save(key,value) { try {sessionStorage.setItem(key,value);} catch {} }
const last='roborsi-v2';
export function recipeQuery(s) {
  if (!s.blocks && !s.tasks.length) return '';
  const params=new URLSearchParams(s.blocks || {goal:s.goal,tasks:s.tasks.map(t=>t.id).join(','),method:s.method,model:s.model});
  if (s.blocks?.data==='episodes') params.set('tasks',s.tasks.map(t=>t.id).join(','));
  if (s.counts.length) params.set('rounds',s.counts.map(c=>c[1]).join(','));
  if (s.missing) params.set('local','missing');
  // Folder names stay in the current tab, out of server logs and shared URLs.
  else if (Object.keys(s.params).length) {
    const str=JSON.stringify(s.params);
    let key=load('current-inputs');
    if (!key || load(key)!==str) {
      key='inputs-'+Array.from(crypto.getRandomValues(new Uint32Array(2))).join('-');
      save('current-inputs',key); save(key,str);
    }
    params.set('local',key);
  }
  return params.toString();
}
export function remember(state) {
  const query=recipeQuery(state);
  save(last,query);
  const dest=location.pathname+(query?'?'+query:'');
  if (!document.querySelector('#wall') && location.pathname+location.search!==dest) history.replaceState(null,'',dest);
  return query;
}
const aliases={'lift-camera':'lift','reward-only':'lift','fr3-camera':'camera','fr3-scene':'table','fr3-cube':'grasp',
  'neso-tools':'efe','rl':'my-harbor','tools':'my-harbor',vision:'arith-image','skills-val':'skills'};
const legacyMethods={'lift-camera':'camera','reward-only':'reward','fr3-camera':'fit','fr3-cube':'policy','skills-val':'validation',
  'tools':'gepa',perturb:'perturb'};

function selection() {
  const p=new URLSearchParams(location.search);
  return ['track','goal','source','framework','tasks','method'].some(k=>p.has(k))?p:new URLSearchParams(load(last)||'');
}
export function readBuild(library,p=selection()) {
  if (!p.size) return assemble(library,{track:'rl'});
  // A retired example must not generate a different run with stale inputs.
  const unknownData=p.has('track') && p.has('data') && !tracks[p.get('track')]?.data.includes(p.get('data'));
  const unknownTask=p.get('tasks')?.split(',').some(id=>id && !['unseen','perturb'].includes(id) &&
    !library.some(t=>t.id===(aliases[id]||id)));
  if (unknownData || unknownTask || (p.has('framework') && !Object.hasOwn(examples,p.get('framework')))) {
    return assemble(library,{track:'rl',tasks:[]});
  }
  if (!p.has('track')) return fromSource(library,readRecipe(library,p));
  const input=Object.fromEntries(p);
  // Bookmarks predating the method picker used the project as the algorithm.
  if (input.track==='harness' && input.recipe==='harness-rsi') input.recipe='gepa';
  if (input.track==='rl' && input.recipe==='neso') {
    input.data??='spatial';
    input.recipe='grpo';
  }
  if (p.has('tasks')) input.tasks=p.get('tasks').split(',');
  if (!Object.hasOwn(tracks,input.track)) return assemble(library,defaults('rl'));
  let state=assemble(library,input);
  if (!state) {
    // Older URLs can contain unsupported combinations. Preserve the dataset
    // where possible, and never apply saved paths to an unrelated preset.
    const {track,data,recipe,tasks}=input;
    const fallback=defaults(track,data,recipe) || defaults(track,data);
    if (!fallback) return assemble(library,defaults(track));
    state=assemble(library,{...fallback,tasks});
  }
  return restoreInputs(state,p);
}
export function readRecipe(library,p=selection()) {
  const framework=p.get('framework');
  const sample=Object.hasOwn(examples,framework) ? example(library,framework) : null;
  const id=p.get('tasks') || '';
  let method=Object.hasOwn(methods,p.get('method')) ? p.get('method') :
    Object.hasOwn(legacyMethods,id) ? legacyMethods[id] : sample?.method;
  let goal=Object.hasOwn(goals,p.get('goal')) ? p.get('goal') : methods[method]?.goal;
  let tasks=[...new Set(id.split(',').map(v=>library.find(t=>t.id===(aliases[v]||v))).filter(Boolean))];
  if (id==='unseen') tasks=library.filter(t=>t.kind==='env' && compatible('eval',[t]).length);
  if (id==='perturb') tasks=library.filter(t=>compatible('eval',[t]).includes('perturb'));
  if (tasks.length && !compatible(null,tasks).length) tasks=tasks.slice(0,1);
  if (!tasks.length && sample) tasks=sample.tasks;
  if (!tasks.length && p.get('source')) {
    const item=library.find(t=>t.source===p.get('source') && (!goal || compatible(goal,[t]).length));
    if (item) tasks=[item];
  }
  if (!tasks.length) return forGoal(library,goal||'model');
  if (!compatible(goal,tasks).length || !goal) goal=methods[compatible(null,tasks)[0]].goal;
  const state=compose(goal,tasks,{method,model:p.get('model')});
  return restoreInputs(state,p);
}
function restoreInputs(state,p) {
  const counts=(p.get('repeat')||p.get('rounds')||'').split(',').map(Number);
  counts.forEach((n,i)=>{if(state.counts[i] && Number.isInteger(n) && n>=1 && n<=100) state.counts[i][1]=n;});
  const key=p.get('local');
  if (key) {
    let data;
    try {if (/^inputs-\d+-\d+$/.test(key)) data=JSON.parse(load(key));} catch {}
    if (data) {
      if (data.separate===true && state.goal==='policy' && state.tasks[0]?.kind==='episodes') state.params.separate=true;
      for(const {key:name} of controls(state)) if(typeof data[name]==='string') state.params[name]=data[name];
    } else state.missing=true;
  }
  return state;
}
