import { playClip, stopClip } from './tasks.js?v=33';
import { methods, goals } from './recipes.js?v=33';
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
  return scene(task.art);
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
// Small diagrams use the same vocabulary in the method tray and the framework.
function drawing(kind) {
  const dot = (x,y,fill='var(--surface)',r=5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const teal = '#79cfdd', orange = '#ff9a71';
  const network = [0,1,2].map(i => [0,1,2,3].map(j => `<path d="M16 ${14+18*i} 48 ${8+16*j} 80 ${14+18*i}"/>`).join('')).join('');
  const groups = [14,32,50].map((y,i) => `<path d="M14 32 45 ${y} 80 32"/>${dot(45,y,i===0 ? teal : 'var(--surface)')}`).join('');
  const body = {
    network: `<g stroke-width="1.3" opacity=".65">${network}</g>` +
      [0,1,2].map(i => dot(16,14+18*i,teal) + dot(80,14+18*i,orange)).join('') +
      [8,24,40,56].map(y=>dot(48,y)).join(''),
    groups: groups + dot(14,32) + dot(80,32,orange,8),
    others: groups + dot(14,32,orange,7) + dot(80,32,teal,7) + '<path d="M33 26v31h24V26z" stroke-dasharray="3 4"/>',
    clip: '<path d="M10 6v49h76"/><path stroke-dasharray="3 4" d="M10 18h76M10 44h76"/><path stroke="#d6603a" stroke-width="4" d="M12 44h20l30-26h22"/>' + dot(32,44,teal) + dot(62,18,orange),
    loop: '<path d="M17 30a30 24 0 0 1 55-11l6 9m2-13-2 13-14-2M79 36a30 24 0 0 1-55 11l-6-9m-2 13 2-13 14 2"/>' + dot(48,32,orange,10),
    episodes: '<path d="M13 13h70M13 32h70M13 51h70"/>' + [13,32,51].map((y,i)=>dot(13,y)+dot(37+i*8,y,teal)+dot(83,y,i===1?orange:teal)).join(''),
    verify: '<path d="M11 51h74"/><path d="M18 50V36h13v14m10 0V25h13v25" fill="#95dbe2"/><path d="M64 50V11h13v39" fill="#ff9a71"/><path d="M12 24h73" stroke-dasharray="3 5"/>',
    store: '<path d="m12 41 36 17 36-17-36-17z" fill="#70bed0"/><path d="m12 30 36 17 36-17-36-17z" fill="var(--surface)"/><path d="m12 19 36 17 36-17L48 2Z" fill="#ffb89a"/><path d="m39 18 7 5 11-9" stroke="#222c38"/>',
  };
  return `<svg class="drawing" viewBox="0 0 96 64" aria-hidden="true" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round">${body[kind]}</svg>`;
}
export { $, $$, icon, reduce, loadEnvironments, setPressed, preview, tile, drawing };
export function goalPicker(select) {
  const small=document.createElement('select');
  small.id='mobile-goal';
  small.setAttribute('aria-label','Training goal');
  small.onchange=()=>select(small.value);
  $('#goal-picker').after(small);
  for (const [key,label] of Object.entries(goals)) {
    small.add(new Option(label,key));
    const btn=document.createElement('button');
    btn.dataset.goal=key;
    btn.title=[...new Set(Object.values(methods).filter(m=>m.goal===key).map(m=>m.name))].join(' · ');
    btn.textContent=label;
    btn.onclick=()=>select(key);
    $('#goal-picker').append(btn);
  }
}

export function taskTitle(s) {
  return s.tasks.length===1?s.tasks[0].name:s.tasks.length+' tasks';
}
export function drawFramework(state) {
  const {tasks,method,model,goal,counts}=state;
  const task=tasks[0], name=methods[method]?.name;
  const first=[tasks.length?taskTitle(state):'Experience',tasks.length>1?new Set(tasks.map(t=>t.suite)).size+' suites':task?.suite || (task?.source==='own'?'Custom inputs':'Task data'),task?.art||'sim'];
  let stages=[first,['Improve','Candidate version','loop'],['Validate','Held-out score','verify'],['Gate','Keep a version','store']];
  if (task) {
    if (goal==='eval') stages=[first,[name,model,'network'],['Evaluate',counts[0][1]+'× per episode','episodes'],['Report','Task scores','verify']];
    else if (method==='coevolve') stages=[first,['GEPA','Improve harness','loop'],['GRPO','Train with harness','network'],['Gate','Keep the best model','store']];
    else if (goal==='policy' && method!=='policy') stages=[first,['Learn reward',method==='camera'?'Camera frames':'Labeled episodes','episodes'],
      ['Improve policy','Frozen reward','loop'],['Test policy','Task success','verify']];
    else if (goal==='model') stages=[first,[task.kind==='demos'?'Load demos':'Collect rollouts',model,'episodes'],
      [name,task.kind==='demos'?'Fine-tuning':'SkyRL','network'],['Gate','Validation score','verify']];
    else stages=[first,[name,model,'loop'],['Validate',({reward:'Label agreement',sim:'Simulation fit',policy:'Regrasp score',harness:'Task score',code:'Candidate score'})[goal],'verify'],
      ['Gate','Keep the best version','store']];
  }
  $('#flow').innerHTML=stages.map(([title,desc,art])=>
    '<div class="node">'+(['network','loop','episodes','verify','store'].includes(art)?drawing(art):scene(art))+
    '<div><b>'+title+'</b><span>'+desc+'</span></div></div>').join('<div class="flow-arrow">'+icon('next')+'</div>');
  $('.return-path').hidden=goal==='eval';
  $('#diagram').setAttribute('aria-label',goal==='eval'?'Evaluation workflow':'Improvement loop');
  $('#feedback-label').textContent=counts.length>1 ? counts.map(([label,n])=>label+' × '+n).join(' · ') :
    counts.length?'Up to '+counts[0][1]+' round'+(counts[0][1]===1?'':'s'):'Next round';
}
