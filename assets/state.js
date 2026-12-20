import {goals,methods,examples,example,compose,forGoal,compatible} from './recipes.js?v=33';
import {controls} from './compiler.js?v=33';

function load(key) { try {return sessionStorage.getItem(key);} catch {return null;} }
function save(key,value) { try {sessionStorage.setItem(key,value);} catch {} }
const last='roborsi-v2';
export function recipeQuery(s) {
  if (!s.tasks.length) return '';
  const params=new URLSearchParams({goal:s.goal,tasks:s.tasks.map(t=>t.id).join(','),method:s.method,model:s.model});
  params.set('rounds',s.counts.map(c=>c[1]).join(','));
  // Folder names stay in the current tab, out of server logs and shared URLs.
  if (Object.keys(s.params).length) {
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

export function readRecipe(library) {
  let p=new URLSearchParams(location.search);
  if (!['goal','source','framework','tasks','method'].some(k=>p.has(k))) p=new URLSearchParams(load(last)||'');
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
  const counts=(p.get('repeat')||p.get('rounds')||'').split(',').map(Number);
  counts.forEach((n,i)=>{if(state.counts[i] && Number.isInteger(n) && n>=1 && n<=100) state.counts[i][1]=n;});
  const key=p.get('local');
  if (key) {
    let data;
    try {if (/^inputs-\d+-\d+$/.test(key)) data=JSON.parse(load(key));} catch {}
    if (data) {
      if (data.separate===true && state.goal==='policy' && state.tasks[0].kind==='episodes') state.params.separate=true;
      for(const {key:name} of controls(state)) if(typeof data[name]==='string') state.params[name]=data[name];
    } else state.missing=true;
  }
  return state;
}
