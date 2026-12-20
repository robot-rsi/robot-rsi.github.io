import './shared.js?v=33';
import { makeLibrary, pool, compose, goals, methods, sources, examples, example, forGoal, selectTasks, compatible, isEval } from './recipes.js?v=33';
import { compile,controls } from './compiler.js?v=33';
import { setupWall, stopClip } from './tasks.js?v=33';
import { $, $$, icon, reduce, loadEnvironments, setPressed, preview, tile, drawing, drawFramework, goalPicker, taskTitle } from './components.js?v=33';
import { readRecipe, remember } from './state.js?v=33';
import { downloadLink } from './run.js?v=33';

const envs=await loadEnvironments();
const library=makeLibrary(envs);
const past=[], recalled=new Map();
let state=readRecipe(library);
let tab=state.tasks[0]?.source==='own'?'settings':'tasks', source=state.tasks[0].source, pending, result;
const pieces=$('#pieces');
const activeTask=t=>state.tasks.includes(t);
const selected=()=>state.tasks[0];
const modelLabel=()=>isEval(state)?'Checkpoint':state.goal==='model'?'Model':'Agent';
function btn(label,fn,into) {
  const b=document.createElement('button');
  b.textContent=label;
  b.onclick=fn;
  into?.append(b);
  return b;
}
function drag(el,slot,apply) {
  el.draggable=true;
  el.ondragstart=e=>{
    e.dataTransfer.setData('text/plain',el.textContent);
    e.dataTransfer.effectAllowed='copy';
    pending={slot,apply};
    $('[data-slot="'+slot+'"]').classList.add('accept');
  };
  el.ondragend=endDrag;
}
function endDrag() {
  pending=null;
  $$('.brick.accept').forEach(el=>el.classList.remove('accept'));
}
for (const el of $$('.brick')) {
  el.ondragover=e=>{ if(pending?.slot===el.dataset.slot) e.preventDefault(); };
  el.ondrop=e=>{
    if (pending?.slot!==el.dataset.slot) return;
    e.preventDefault();
    const apply=pending.apply;
    endDrag();
    apply();
  };
}
function animate(slot,rect) {
  if (!slot || reduce.matches || $('dialog[open]')) return;
  const target=$('[data-slot="'+slot+'"]'),dest=target.getBoundingClientRect();
  if (rect && dest.bottom>0 && dest.top<innerHeight) {
    const chip=document.createElement('div');
    chip.className='flying-brick';
    Object.assign(chip.style,{background:getComputedStyle(target).backgroundColor,
      left:rect.x+rect.width/2-24+'px',top:rect.y+rect.height/2-15+'px'});
    document.body.append(chip);
    const dx=dest.x+dest.width/2-rect.x-rect.width/2, dy=dest.y+dest.height/2-rect.y-rect.height/2;
    chip.animate([{transform:'rotate(-9deg)'},{transform:'translate('+dx+'px,'+dy+'px) rotate(0)',opacity:.6}],
      {duration:245,easing:'ease-in'}).finished.then(()=>chip.remove());
  }
  target.animate([{transform:'translateY(-6px)'},{transform:'translateY(3px)'},{transform:'none'}],
    {duration:220,delay:rect?200:0,easing:'ease-out'});
}

const focusKey=el=>['id','value','type','count','field'].find(key=>el?.dataset?.[key]);
function change(next,slot,el,part=tab) {
  const rect=el?.getBoundingClientRect();
  if (state.tasks.length) recalled.set(state.goal,state);
  past.push(state);
  if (past.length>80) past.shift();
  state=next;
  if (selected()) source=selected().source;
  if (!selected()) recalled.delete(state.goal);
  tab=selected()?part:'tasks';
  if (tab==='method' && state.choices.length===1) tab='tasks';
  render();
  animate(slot,rect);
}
function pick(task,el,addOnly=false) {
  const tasks=selectTasks(state.tasks,task,addOnly);
  if (addOnly && activeTask(task)) return;
  change(compose(state.goal,tasks,state),'tasks',activeTask(task)?null:el,
    task.source==='own'?'settings':'tasks');
}
function taskButton(t,modal=false) {
  const b=tile(t,modal);
  b.onclick=()=>pick(t,modal?null:b);
  if (!modal) drag(b,'tasks',()=>pick(t,null,true));
  return b;
}
function checks() {
  for (const b of $$('.task-piece')) {
    const yes=state.tasks.some(t=>t.id===b.dataset.id);
    b.setAttribute('aria-pressed',yes);
    b.querySelector('.badge').innerHTML=icon(yes?'check':'add');
  }
  $('#done').textContent=state.tasks.length?'Done · '+taskTitle(state):'Done';
  $('#add-all').disabled=!filtered.some(t=>!activeTask(t));
  $('#add-all').textContent='Add all'+(filtered.length?' '+filtered.length:'');
}
function choose(key,value,el) {
  const next=compose(state.goal,state.tasks,{...state,[key]:value});
  change(next,key,el);
}
function choice(key,value,name,desc,art,into) {
  const b=btn('',()=>choose(key,value,b),into);
  b.className='choice-piece';
  b.dataset.value=value;
  b.setAttribute('aria-pressed',state[key]===value);
  b.innerHTML=drawing(art)+'<span><b>'+name+'</b>'+desc+'</span><i>'+icon('check')+'</i>';
  drag(b,key,()=>choose(key,value));
}
function showTasks() {
  const available=pool(library,state.goal);
  const group=$('#source-picker');
  group.replaceChildren();
  const grouped=available.length>10;
  group.hidden=!grouped;
  if(grouped) {
    for(const key of new Set(available.map(t=>t.source))) {
      const b=btn(sources[key],()=>{source=key;showShelf();},group);
      b.dataset.type=key;
    }
    setPressed('#source-picker button','type',source);
  }
  let list=grouped?available.filter(t=>t.source===source):available;
  if(isEval(state)) list=[...list.filter(t=>!t.suite),...list.filter(t=>t.suite)];
  const multiple=list.filter(t=>t.kind==='env');
  const browse=$('#browse');
  browse.hidden=multiple.length<7;
  if(!browse.hidden) browse.innerHTML=icon('search')+' Browse all '+multiple.length+' tasks';
  if (list.length>6 && multiple.length>6) {
    const extras=list.slice(6).filter(activeTask);
    list=[...extras,...list].slice(0,6);
  }
  pieces.className='task-grid'+(list.length<=2?' compact':'')+(list.length>6?' many':'');
  pieces.append(...list.map(t=>taskButton(t)));
  const one=state.choices.length===1;
  $('#continue').innerHTML=(one?'Settings':'Choose recipe')+icon('next');
  if (list.length<=4 && selected() && (!grouped || selected().source===source)) {
    const label=document.createElement('div');
    label.className='method-line';
    const rule=methods[state.method];
    label.innerHTML=drawing(rule.art)+'<span><b>'+rule.name+'</b>'+rule.description+'</span>';
    pieces.append(label);
  }
}
function inputSettings() {
  const panel=$('#settings');
  panel.replaceChildren();
  const fields=controls(state);
  if (state.models.length>1) {
    const selector=document.createElement('div');
    selector.className='choice-grid model-grid';
    for (const value of state.models) choice('model',value,value,'','network',selector);
    panel.append(selector);
  } else {
    const p=document.createElement('div');
    p.className='fixed-agent';
    p.innerHTML=drawing('network')+'<span>'+modelLabel()+'</span><b>'+state.model+'</b>';
    panel.append(p);
  }
  if (fields.length) {
    const t=selected();
    const box=document.createElement('details');
    box.id='paths';
    box.open=t.source==='own' || Object.keys(state.params).length>0 || state.method==='titan';
    box.innerHTML='<summary>Input paths</summary>';
    const form=document.createElement('div');
    form.className='paths';
    const split=fields.some(f=>f.key==='obs');
    if (split) {
      const toggle=document.createElement('label');
      toggle.className='detach';
      toggle.innerHTML='<input type="checkbox"> Use separate task and start folders';
      const checkbox=toggle.querySelector('input');
      checkbox.checked=!!state.params.separate;
      checkbox.onchange=()=>{
        const params={...state.params};
        if (checkbox.checked) params.separate=true;
        else for(const name of ['separate','task_def','starts']) delete params[name];
        change({...state,params});
        $('#paths').open=true;
        $('.detach input').focus({preventScroll:true});
      };
      box.append(toggle);
    }
    const hint={episodes:state.params.separate?'Keep the task horizon consistent with the simulator. Supply split starts for training, validation and test.':state.goal==='reward'?'Match each episode ID to a label in labels.json.':
      'Use a compatible MuJoCo target with task.yaml and held-out starts.',
      demos:'Use demos.jsonl or rr-demos/2. Validation runs on GSM8K.',
      harbor:'Point to task directories and the folder containing splits.toml.',
      skills:'Use ASPIRE task tables with simulation settings and trajectories.'}[t.kind];
    if (hint) {
      const p=document.createElement('p');
      p.textContent=hint;
      box.append(p);
    }
    for(const field of fields) {
      const label=document.createElement('label');
      label.textContent=field.label;
      const input=document.createElement('input');
      input.type='text'; input.spellcheck=false;input.autocomplete='off';
      input.dataset.field=field.key;
      input.value=field.value;
      input.maxLength=320;
      input.setAttribute('aria-invalid',!field.valid);
      let editing=false;
      input.onblur=()=>{editing=false;};
      input.oninput=()=>{
        if (!editing) {past.push(state);editing=true;$('#undo-btn').disabled=false;}
        const params={...state.params,[field.key]:input.value};
        if (input.value===field.initial) delete params[field.key];
        state={...state,params,missing:false};
        input.setAttribute('aria-invalid',!controls(state).find(f=>f.key===field.key).valid);
        publish();
      };
      label.append(input);form.append(label);
    }
    box.append(form);
    panel.append(box);
  }
  if (!fields.length) {
    const note=document.createElement('p');
    note.className='run-note';
    note.textContent=state.runs.length===2?'Two files run in order. The second uses the harness saved by the first.':
      isEval(state)?'Each repeat scores the checkpoint on the same episodes. Weights stay fixed.':
      ({code:'Each round proposes a new version of the program.',sim:'The gate keeps the simulator with the better validation score.',
        policy:'The final score comes from the task’s own success rule.',reward:'Validation measures agreement with held-out labels.',
        harness:'The gate compares candidate harnesses on held-out tasks.'})[state.goal] || '';
    if (note.textContent) panel.append(note);
  }
}

function showShelf() {
  const single=state.choices.length===1;
  $('[data-part="method"]').hidden=single;
  $('[data-part="settings"] span').textContent=single?'2':'3';
  $('.steps-bar').classList.toggle('two',single);
  if (single && tab==='method') tab='tasks';
  const key=focusKey(document.activeElement), prev=key && document.activeElement.dataset[key];
  setPressed('[data-part]','part',tab);
  $('#source-picker').hidden=$('#browse').hidden=true;
  $('#settings').hidden=tab!=='settings';
  pieces.hidden=tab==='settings';
  pieces.querySelectorAll('.task-piece').forEach(stopClip);
  pieces.replaceChildren();
  $('#continue').disabled=!selected();
  if(tab==='tasks') showTasks();
  if(tab==='method') {
    pieces.className='choice-grid';
    for(const value of state.choices) {
      const {name,description,art}=methods[value];
      choice('method',value,name,description,art,pieces);
    }
    $('#continue').innerHTML='Settings'+icon('next');
  }
  if(tab==='settings') {
    inputSettings();
    $('#continue').innerHTML='View YAML'+icon('next');
  }
  checks();
  if (key && !$('#catalog').open) $$('#ingredients button').find(b=>b.dataset[key]===prev)?.focus({preventScroll:true});
}
function showPart(part) {
  tab=selected()?part:'tasks';
  showShelf();
  if ($('#ingredients').getBoundingClientRect().top<65) $('#ingredients').scrollIntoView({block:'start'});
}
for(const b of $$('[data-part]')) b.onclick=()=>showPart(b.dataset.part);
$('#continue').onclick=()=>{
  if(tab==='settings') {if(result) $('#view-yaml').click();return;}
  showPart(tab==='tasks' && state.choices.length>1?'method':'settings');
};
function renderStack() {
  const {tasks,counts,model,method}=state;
  const top=$('#task-block');
  top.classList.toggle('empty',!selected());
  top.innerHTML='<button class="block-edit" data-edit="tasks">'+icon('stack')+'<b>'+
    (tasks.length?(tasks.length===1?'Task':taskTitle(state)):'Add tasks')+'</b>'+icon('edit')+'</button>';
  if (tasks.length) {
    const strip=document.createElement('div');
    strip.className='picked'+(tasks.length===1?' single':'');
    for(const t of tasks) {
      const remove=btn('',()=>change(compose(state.goal,tasks.filter(item=>item!==t),state),'tasks',null,'tasks'),strip);
      remove.setAttribute('aria-label','Remove '+t.name);
      remove.title='Remove '+t.name;
      remove.innerHTML=preview(t)+(tasks.length===1?'<b>'+t.name+'</b>':'')+icon('close');
    }
    top.append(strip);
    strip.scrollLeft=strip.scrollWidth;
  }
  for(const [id,part,sym,title,value] of [
    ['method','method','flask','Recipe',methods[method]?.name],
    ['model','settings','chip',modelLabel(),model],
  ]) $('#'+id+'-block').innerHTML='<button class="block-edit" data-edit="'+part+'">'+icon(sym)+
    '<span>'+title+'</span><b>'+(value||'Choose')+'</b>'+icon('edit')+'</button>';
  for(const b of $$('[data-edit]')) b.onclick=()=>showPart(b.dataset.edit);
  if (state.choices.length===1) {
    const fixed=$('#method-block button');
    fixed.disabled=true;
    fixed.querySelector('.line:last-child')?.remove();
  }
  const counters=$('#counters');
  counters.replaceChildren();
  counts.forEach(([title,num],i)=>{
    const row=document.createElement('div');
    row.className='rounds';
    row.innerHTML='<span>'+title+'</span><div></div>';
    for(const delta of [-1,1]) {
      const b=btn('',()=>{
        const next=counts.map(([label,n],k)=>[label,k===i?n+delta:n]);
        change({...state,counts:next});
        $('[data-count="'+i+'-'+delta+'"]')?.focus({preventScroll:true});
      },row.lastChild);
      b.dataset.count=i+'-'+delta;
      b.setAttribute('aria-label',(delta===1?'Increase ':'Decrease ')+title.toLowerCase());
      b.disabled=num+delta<1 || num+delta>100;
      b.innerHTML=icon(delta===1?'add':'minus');
      if (delta<0) {
        const out=document.createElement('output');out.textContent=num;row.lastChild.append(out);
      }
    }
    counters.append(row);
  });
  $('#undo-btn').disabled=!past.length;
  $('#reset-btn').disabled=!selected();
  $('#announce').textContent=selected()?[goals[state.goal],taskTitle(state),methods[method].name,model].join(', '):'Choose a task';
}

function publish() {
  result=state.missing?null:compile(state);
  $('#launch-bar').hidden=!result;
  $('#copy-recipe').disabled=!result;
  $('#preview').setAttribute('aria-disabled',!result);
  $('#continue').disabled=!selected() || (tab==='settings' && !result);
  const invalid=controls(state).find(f=>!f.valid);
  $('#status').hidden=!invalid && !state.missing;
  $('#status').textContent=state.missing?'Re-enter the input paths in Settings on this device.':!invalid?'':invalid.key==='obs'?
    'Separate signal names with commas.':'Enter a folder using letters, numbers, spaces, dots, slashes, _ or -.';
  if (!result) {
    $('#preview').removeAttribute('href');
    $('#view-framework').removeAttribute('href');
    if (!selected()) remember(state);
    return;
  }
  const query=remember(state);
  $('#preview').href='guide.html?'+query+'#run';
  $('#view-framework').href='framework.html?'+query;
  const multiple=result.files.length>1;
  $('#copy-recipe span').textContent=multiple?'Copy command':'Copy YAML';
  $('#view-yaml span').textContent=multiple?'View 2 files':'View YAML';
  $('#primary-code').textContent=multiple?result.command:result.files[0].yaml;
  $('#launch-line').textContent=result.run;
  $('.export-tabs').replaceChildren();
  const views=[...result.files,{name:'One command',yaml:result.command}];
  views.forEach(({name,yaml},i)=>{
    const select=()=>{
      const script=i===views.length-1;
      $('#export-text').textContent=yaml;
      $('#export-text').scrollTop=$('#export-text').scrollLeft=0;
      $('#download').hidden=script;
      if (!script) downloadLink($('#download'),result.files[i]);
      $('#copy-code span').textContent=script?'Copy command':'Copy YAML';
      setPressed('.export-tabs button','view',name);
    };
    const b=btn(name,select,$('.export-tabs'));
    b.dataset.view=name;
  });
  $('.export-tabs button').click();
}
function render() {
  setPressed('[data-goal]','goal',state.goal);
  $('#mobile-goal').value=state.goal;
  for(const b of $$('[data-part]')) b.disabled=b.dataset.part!=='tasks' && !selected();
  showShelf();
  renderStack();
  publish();
  if ($('#diagram')) drawFramework(state);
}
goalPicker(goal=>{
  if(goal===state.goal) return;
  const next=compatible(goal,state.tasks).length?forGoal(library,goal,state):recalled.get(goal)||forGoal(library,goal);
  change(next,'tasks',null,'tasks');
});
for(const [key,[name]] of Object.entries(examples)) {
  const s=example(library,key);
  const button=btn('',()=>{
    $('#examples').close();
    change(s,'method',null,'tasks');
  },$('#example-list'));
  button.dataset.framework=key;
  button.innerHTML=drawing(methods[s.method].art)+'<span><b>'+name+'</b>'+goals[s.goal]+'</span>'+icon('next');
}
$('#undo-btn').onclick=()=>{
  if (!past.length) return;
  state=past.pop();source=selected()?.source || source;
  if(!selected()) tab='tasks';
  render();
};
$('#reset-btn').onclick=()=>change(compose(state.goal,[]),'tasks',null,'tasks');
for (const card of $$('.experience')) card.onclick=()=>{
  const key=card.dataset.source;
  const tasks=key==='sim'?example(library,'skyrl').tasks:[library.find(t=>t.source===key)];
  const goal=methods[compatible(null,tasks)[0]].goal;
  change(compose(goal,tasks,state),'tasks',null,'tasks');
};

let filtered=[];
for (const name of new Set(envs.map(t=>t.suite))) $('#suite').add(new Option(name,name));
function showCatalog() {
  const q=$('#find').value.toLowerCase().trim(),suite=$('#suite').value;
  filtered=pool(library,state.goal).filter(t=>t.suite && (!suite || t.suite===suite) &&
    [t.name,t.suite,t.id].join(' ').toLowerCase().includes(q));
  const all=$('#all-tasks');
  all.querySelectorAll('.task-piece').forEach(stopClip);
  all.replaceChildren(...filtered.map(t=>taskButton(t,true)));
  if (!filtered.length) all.textContent='No matching tasks.';
  all.scrollTop=0;
  checks();
}
$('#find').oninput=$('#suite').onchange=showCatalog;
$('#browse').onclick=()=>{$('#catalog').showModal();showCatalog();$('#find').focus();};
$('#catalog').onclose=()=>$$('#all-tasks .task-piece').forEach(stopClip);
$('#done').onclick=()=>$('#catalog').close();
$('#add-all').onclick=()=>change(compose(state.goal,[...new Set([...state.tasks.filter(t=>t.suite),...filtered])],state),'tasks');
function startWall() {
  const demos = ['pnp_counter_to_sink', 'drawer_open', 'fiber_bundling_09',
    'texas_holdem', 'turn_on_microwave', 'hedgehog_in_cage_02',
    'object_orange_juice_in_basket_illumination_switch', 'pick_and_place_color', 'basketball']
    .map(file => library.find(task => task.file === file)).filter(Boolean);
  const dialog = $('#demo');
  const player = dialog.querySelector('video');
  let current = 0;
  function show(i) {
    current = (i + demos.length) % demos.length;
    const task = demos[current];
    $('#demo-suite').textContent = task.suite;
    $('#demo-name').textContent = task.name;
    $('#demo-config').innerHTML = (activeTask(task) ? 'View in recipe' : 'Add to recipe') + ' <span class="arr">→</span>';
    player.poster = 'assets/media/' + task.file + '.jpg';
    player.src = 'assets/media/' + task.file + '.mp4';
    if (!dialog.open) dialog.showModal();
    player.play().catch(() => {});
  }
  dialog.onclose = () => { player.pause(); player.removeAttribute('src'); player.load(); };
  dialog.onkeydown = e => {
    if (e.target === player) return;
    if (e.key === 'ArrowRight') show(current + 1);
    if (e.key === 'ArrowLeft') show(current - 1);
  };
  $$('[data-step]').forEach(el => el.onclick = () => show(current + Number(el.dataset.step)));
  $('#demo-config').onclick = () => {
    const task=demos[current];
    change(compose('model',selectTasks(state.tasks,task,true),state),'tasks',null,'tasks');
  };
  setupWall(demos, show);
}
if ($('#wall')) startWall();
render();
