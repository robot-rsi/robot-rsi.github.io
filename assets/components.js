import {projects} from './examples.js?v=55';
import {logo,dataLogo,modelLogo} from './logos.js?v=55';
import { playClip, stopClip } from './tasks.js?v=33';
import { tracks, datasets, recipes, labels, activeTracks } from './blocks.js?v=55';
import { methods } from './recipes.js?v=55';
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const icon = id => `<svg class="line" aria-hidden="true"><use href="#${id}"/></svg>`;
const scene = id => `<svg class="scene" aria-hidden="true" viewBox="0 0 240 155"><use href="assets/scenes.svg?v=33#${id}"/></svg>`;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
async function loadEnvironments() {
  try {
    const response = await fetch('data/environments.json?v=33');
    if (!response.ok) throw new Error('Task catalog unavailable');
    return await response.json();
  } catch (err) {
    ($('main .section') || $('main')).textContent = 'Could not load the task catalog. Reload the site through its HTTP server.';
    if ($('#motion')) $('#motion').hidden = true;
    throw err;
  }
}
function setPressed(selector, key, selected) {
  for (const btn of $$(selector)) btn.setAttribute('aria-pressed', btn.dataset[key] === selected);
}
function preview(task) {
  if (task.suite) return `<img loading="lazy" draggable="false" src="assets/media/${task.file}.jpg" alt="">`;
  return dataLogo(task.id)||scene(task.art);
}
function tile(task, modal = false) {
  const button = document.createElement('button');
  button.className = 'task-piece';
  button.dataset.id = task.id;
  button.title = task.suite ? task.suite + ' · ' + task.name : task.name;
  button.innerHTML = `<span class="img">${preview(task)}</span><span class="badge"></span>
    <span class="task-name">${task.name}</span>${modal && task.suite ? '<span class="task-type">' + task.suite + '</span>' : ''}`;
  if (task.suite) {
    button.dataset.video = 'assets/media/' + task.file + '.mp4';
    button.onpointerenter = e => { if (e.pointerType === 'mouse' && !reduce.matches) playClip(button); };
    button.onpointerleave = () => stopClip(button);
  }
  return button;
}
// Small diagrams for the workflow page and guide.
function makeDrawings() {
  const dot = (x,y,fill='var(--surface)',r=5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const teal = '#79cfdd', orange = '#ff9a71';
  const network = [0,1,2].map(i => [0,1,2,3].map(j => `<path d="M16 ${14+18*i} 48 ${8+16*j} 80 ${14+18*i}"/>`).join('')).join('');
  const groups = [14,32,50].map((y,i) => `<path d="M14 32 45 ${y} 80 32"/>${dot(45,y,i===0 ? teal : 'var(--surface)')}`).join('');
  const loop = '<path d="M17 30a30 24 0 0 1 55-11l6 9m2-13-2 13-14-2M79 36a30 24 0 0 1-55 11l-6-9m-2 13 2-13 14 2"/>';
  return {
    fast: '<rect x="5" y="8" width="53" height="43" rx="7" fill="#a2e1e6" stroke="#203741"/>'+
      '<path d="M9 43 24 26 33 36 42 28 54 43" stroke="#203741"/>'+dot(42,19,orange,5)+
      '<path d="M51 24h31q7 0 7 7v12q0 7-7 7H65l-11 9v-9h-3q-7 0-7-7V31q0-7 7-7Z" fill="#ffbe94" stroke="#203741"/>'+
      '<path d="M54 34h25M54 41h16" stroke="#203741"/>',
    tool: '<path d="M22 32h12q6 0 6-6v-5q0-6 6-6h15M40 30v13q0 6 6 6h15"/>' +
      dot(16,32,teal,8)+'<rect x="61" y="5" width="24" height="20" rx="5" fill="#ffbb94"/><path d="M68 15h10M73 10v10"/>'+
      '<rect x="61" y="39" width="24" height="20" rx="5" fill="#9cdee7"/><path d="m67 49 4 4 8-9"/>',
    cispo: '<path d="M8 55h80"/><path d="M15 55V36h13v19m26 0V29h13v26" fill="#95dbe2"/>'+
      '<path d="M34 55V22h13v33m26 0V22h13v33" fill="#ffb18b"/><path d="M34 19V8h13v11m26 0V4h13v15" stroke-dasharray="3 4" opacity=".65"/>'+
      '<path d="M7 22h82" stroke="#d6603a" stroke-width="3"/>',
    opd: '<path d="M14 12 38 32 14 52M14 32h24M48 32h14m-6-6 6 6-6 6M78 19v26"/>'+
      [12,32,52].map(y=>dot(14,y,teal,6)).join('')+dot(38,32)+dot(78,19,orange,7)+dot(78,45,orange,7),
    dagger: '<path d="M10 43h23l26-26h25"/><path d="m33 43 27 7h24" stroke-dasharray="4 5"/>'+
      dot(10,43)+dot(33,43,teal,6)+dot(60,50)+dot(60,17,orange,7)+dot(84,17)+'<path d="M60 38V29m-5 5 5-5 5 5"/>',
    r2si: '<path d="M14 32 45 16 80 24M14 32 45 48 80 57M45 48 80 40"/>'+
      '<path d="M14 32 45 16 80 7" stroke="#d6603a" stroke-width="4"/>'+
      dot(14,32,teal,7)+dot(45,16)+dot(45,48)+dot(80,7,orange,6)+dot(80,24)+dot(80,40)+dot(80,57),
    build: loop+'<path d="M48 16 63 24V40L48 48 33 40V24Z" fill="#a2e1e6" stroke="#203741"/>'+
      '<path d="M33 24 48 16 63 24 48 32Z" fill="#ffb18b" stroke="#203741"/><path d="M48 32v16" stroke="#203741"/>',
    policy: '<rect x="6" y="8" width="52" height="48" rx="8" fill="#a2e1e6" stroke="#203741"/>'+
      '<path d="m23 25-8 7 8 7m18-14 8 7-8 7m-6-18-6 22" stroke="#203741" stroke-width="3"/>'+
      '<path d="M58 32h18m-6-6 6 6-6 6"/>'+dot(85,32,orange,7),
    circle: '<rect x="22" y="6" width="52" height="52" rx="4"/>'+dot(39,23,teal,15)+dot(60,44,orange,12)+dot(62,16,'var(--surface)',8)+dot(32,48,'var(--surface)',8),
    network: `<g stroke-width="1.3" opacity=".65">${network}</g>` +
      [0,1,2].map(i => dot(16,14+18*i,teal) + dot(80,14+18*i,orange)).join('') +
      [8,24,40,56].map(y=>dot(48,y)).join(''),
    groups: groups + dot(14,32) + dot(80,32,orange,8),
    others: groups + dot(14,32,orange,7) + dot(80,32,teal,7) + '<path d="M33 26v31h24V26z" stroke-dasharray="3 4"/>',
    clip: '<path d="M10 6v49h76"/><path stroke-dasharray="3 4" d="M10 18h76M10 44h76"/><path stroke="#d6603a" stroke-width="4" d="M12 44h20l30-26h22"/>' + dot(32,44,teal) + dot(62,18,orange),
    loop: loop + dot(48,32,orange,10),
    episodes: '<path d="M13 13h70M13 32h70M13 51h70"/>' + [13,32,51].map((y,i)=>dot(13,y)+dot(37+i*8,y,teal)+dot(83,y,i===1?orange:teal)).join(''),
    verify: '<path d="M11 51h74"/><path d="M18 50V36h13v14m10 0V25h13v25" fill="#95dbe2"/><path d="M64 50V11h13v39" fill="#ff9a71"/><path d="M12 24h73" stroke-dasharray="3 5"/>',
    store: '<path d="m12 41 36 17 36-17-36-17z" fill="#70bed0"/><path d="m12 30 36 17 36-17-36-17z" fill="var(--surface)"/><path d="m12 19 36 17 36-17L48 2Z" fill="#ffb89a"/><path d="m39 18 7 5 11-9" stroke="#222c38"/>',
  };
}
const drawings=makeDrawings();
function drawing(kind) {
  return `<svg class="drawing" viewBox="0 0 96 64" aria-hidden="true" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round">${drawings[kind]}</svg>`;
}
export { $, $$, icon, reduce, loadEnvironments, setPressed, preview, tile, drawing };
export function methodMark(id) {
  const rule=recipes[id]||methods[id];
  const mark=Object.hasOwn(projects,id)?'':logo(id);
  return mark||(rule?drawing(Object.hasOwn(drawings,id)?id:rule.art):'');
}
export function goalPicker(select) {
  const picker=$('#goal-picker');
  let active=[],modular=false;
  for (const [key,track] of Object.entries(tracks)) {
    const btn=document.createElement('button');
    btn.dataset.goal=key;
    btn.title=track.action;
    btn.textContent=track.name;
    btn.onclick=()=>{
      if (modular && active.length===1 && active[0]===key) return;
      select(key);
    };
    picker.append(btn);
  }
  return state=>{
    active=activeTracks(state);
    modular=!!state.blocks;
    for (const btn of picker.children) btn.setAttribute('aria-pressed',active.includes(btn.dataset.goal));
  };
}

export function taskTitle(s) {
  return s.tasks.length===1?s.tasks[0].name:s.tasks.length+' tasks';
}
export function experienceTitle(state) {
  const b=state.blocks;
  if (!b) return taskTitle(state);
  if (b.data!=='episodes' || !state.tasks.length) return datasets[b.data].name;
  const suites=[...new Set(state.tasks.map(t=>t.suite))];
  return suites.length===1?'EFE · '+suites[0]:'EFE · '+suites.length+' suites';
}
function blockFlow(state) {
  const b=state.blocks;
  const r=recipes[b.recipe];
  const input=[experienceTitle(state),b.data==='episodes'?taskTitle(state):({
    sft:'Demonstrations',rl:'Training tasks',harness:b.recipe==='aspire'?'Task tables':'Agent tasks',
    artifact:b.recipe==='build'?'Video and depth':'Simulation',
  })[b.track],null,dataLogo(b.data)];
  const model=state.model;
  const recipe=subtitle=>[r.name,subtitle,null,methodMark(b.recipe)];
  if (b.track==='sft') return [input,recipe(labels[b.backend]),[model,'Fine-tune weights','network',modelLogo(b.model)],
    ['Checkpoint','Keep latest','store']];
  if (state.preset?.projectId==='neso') return [input,['Rollouts','Robot tools','episodes'],recipe(labels[b.backend]),['Validate','Policy checkpoint','verify']];
  if (b.track==='rl') return [input,['Rollouts',model,'episodes',modelLogo(b.model)],recipe(labels[b.backend]),['Validate','Model checkpoint','verify']];
  if (b.track==='harness') return [input,[labels[b.base],'Worker · '+model,'episodes',logo(b.base)],recipe('Proposer · '+labels[b.proposer]),['Validate','Keep the better harness','verify']];
  return [input,[labels[b.base],model,'network',logo(b.base)],recipe(b.recipe==='build'?'Fit scene':'Update policy'),
    ['Validate',b.recipe==='build'?'Scene fit':'Regrasp score','verify']];
}
export function drawFramework(state) {
  const {tasks,method,model,goal,counts}=state;
  const task=tasks[0], name=methods[method]?.name;
  const first=[tasks.length?taskTitle(state):'Experience',tasks.length>1?new Set(tasks.map(t=>t.suite)).size+' suites':task?.suite || (task?.source==='own'?'Custom inputs':'Task data'),task?.art||'sim',dataLogo(task?.id)];
  let stages=[first,['Improve','Candidate version','loop'],['Validate','Held-out score','verify'],['Gate','Keep a version','store']];
  if (state.blocks) stages=blockFlow(state);
  else if (task) {
    if (goal==='eval') stages=[first,[name,model,null,methodMark(method)],['Evaluate',counts[0][1]+'× per episode','episodes'],['Report','Task scores','verify']];
    else if (method==='coevolve') stages=[first,['GEPA','Improve harness',null,methodMark('gepa')],['GRPO','Train with harness',null,methodMark('grpo')],['Gate','Keep the best model','store']];
    else if (goal==='policy' && method!=='policy') stages=[first,['Learn reward',method==='camera'?'Camera frames':'Labeled episodes','episodes'],
      ['Improve policy','Frozen reward','loop'],['Test policy','Task success','verify']];
    else if (goal==='model') stages=[first,['Collect rollouts',model,'episodes'],
      [name,'SkyRL',null,methodMark(method)],['Gate','Validation score','verify']];
    else stages=[first,[name,model,null,methodMark(method)],['Validate',({reward:'Label agreement',sim:'Simulation fit',policy:'Regrasp score',harness:'Task score',code:'Candidate score'})[goal],'verify'],
      ['Gate','Keep the best version','store']];
  }
  $('#flow').innerHTML=stages.map(([title,desc,art,mark])=>
    '<div class="node">'+(mark||(['network','loop','episodes','verify','store','groups','others','clip'].includes(art)?drawing(art):scene(art)))+
    '<div><b>'+title+'</b><span>'+desc+'</span></div></div>').join('<div class="flow-arrow">'+icon('next')+'</div>');
  $('.return-path').hidden=goal==='eval' || state.blocks?.track==='sft';
  $('#diagram').setAttribute('aria-label',goal==='eval'?'Evaluation workflow':'Improvement loop');
  $('#feedback-label').textContent=counts.length>1 ? counts.map(([label,n])=>label+' × '+n).join(' · ') :
    counts.length?'Up to '+counts[0][1]+' round'+(counts[0][1]===1?'':'s'):'Next round';
}
