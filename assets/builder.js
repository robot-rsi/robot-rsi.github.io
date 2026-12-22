import {logo,dataLogo,exampleLogo,modelLogo} from './logos.js?v=45';
import './shared.js?v=33';
import { makeLibrary, pool, compose, goals, methods, sources, examples, example, selectTasks, isEval } from './recipes.js?v=42';
import { compile,controls } from './compiler.js?v=45';
import { setupWall, stopClip } from './tasks.js?v=33';
import { $, $$, icon, reduce, loadEnvironments, setPressed, preview, tile, drawing, methodMark, drawFramework, goalPicker, taskTitle, experienceTitle } from './components.js?v=46';
import { tracks,datasets,recipes,fields,labels,options,defaults,selectBlock,pairingHint,assemble,revise,fromSource,checkpoints,activeTracks } from './blocks.js?v=46';
import { readBuild, remember, recipeQuery } from './state.js?v=46';
import { downloadLink } from './run.js?v=45';

const envs=await loadEnvironments();
const library=makeLibrary(envs);
const startingQueries=Object.fromEntries(Object.keys(tracks).map(track=>[track,recipeQuery(assemble(library,defaults(track)))]));
const past=[], recalled=new Map();
let state=readBuild(library);
let tab=state.tasks[0]?.source==='own'?'settings':'tasks', source=state.tasks[0]?.source, pending, result;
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

const focusKey=el=>['block','id','value','type','count','field'].find(key=>el?.dataset?.[key]);
function change(next,slot,el,part=tab) {
  const rect=el?.getBoundingClientRect();
  if (state.blocks && state.tasks.length) recalled.set(state.blocks.track,state);
  past.push(state);
  if (past.length>80) past.shift();
  state=next;
  if (selected()) source=selected().source;

  tab=selected()?part:'tasks';
  if (!state.blocks && tab==='method' && state.choices.length===1) tab='tasks';
  render();
  animate(slot,rect);
}
function withTasks(tasks) {
  return state.blocks?revise(library,state,'tasks',tasks.map(t=>t.id)):compose(state.goal,tasks,state);
}
function pick(task,el,addOnly=false) {
  const tasks=selectTasks(state.tasks,task,addOnly);
  if (addOnly && activeTask(task)) return;
  change(withTasks(tasks),'tasks',activeTask(task)?null:el,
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
function choice(key,value,name,desc,mark,into) {
  const b=btn('',()=>choose(key,value,b),into);
  b.className='choice-piece';
  b.dataset.value=value;
  b.setAttribute('aria-pressed',state[key]===value);
  b.innerHTML=mark+'<span><b>'+name+'</b>'+desc+'</span><i>'+icon('check')+'</i>';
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
  if(!browse.hidden) browse.innerHTML=icon('search')+' Browse compatible tasks';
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
    label.innerHTML=methodMark(state.method)+'<span><b>'+rule.name+'</b>'+rule.description+'</span>';
    pieces.append(label);
  }
}
function optionButton(into,slot,key,value,label,visual='') {
  const current=state.blocks[key]===value;
  const next=selectBlock(state.blocks,key,value,state.tasks);
  const button=btn('',null,into);
  button.className='ingredient';
  button.dataset.block=key+'-'+value;
  button.setAttribute('aria-pressed',current);
  button.innerHTML=visual+'<b>'+label+'</b>'+(current?icon('check'):'');
  button.disabled=!next;
  if (!next) {
    const hint=pairingHint(state.blocks,key,value,state.tasks);
    if (hint) {
      button.title=hint;
      button.setAttribute('aria-description',hint);
    }
    return button;
  }
  const select=el=>{
    if (current) {
      if (value==='episodes') $('#browse').click();
      return;
    }
    // Input paths can change while this settings panel stays open.
    change(assemble(library,next,state),slot,el);
  };
  button.onclick=()=>select(button);
  drag(button,slot,()=>select());
  return button;
}
function trayNote(text) {
  const note=document.createElement('p');
  note.className='tray-note';
  note.textContent=text;
  pieces.append(note);
}
function showData() {
  const b=state.blocks;
  pieces.className='data-tray '+b.track;
  if (b.track==='artifact') pieces.classList.add('pair');
  for (const id of tracks[b.track].data) {
    const item=datasets[id];
    const button=optionButton(pieces,'tasks','data',id,item.name,dataLogo(id));
    if (id==='episodes' && !button.disabled) button.title='Select scenes across EFE simulators';
    if (id==='table' || id==='grasp') button.insertAdjacentHTML('beforeend','<span>'+(id==='table'?'Simulator':'Policy')+'</span>');
  }
  const browse=$('#browse');
  browse.hidden=b.data!=='episodes';
  if (!browse.hidden) browse.innerHTML=icon('search')+' Choose tasks';
  $('#continue').innerHTML='Choose recipe'+icon('next');
}
function showRecipes() {
  const b=state.blocks;
  pieces.className='recipe-tray '+b.track;
  for (const id of tracks[b.track].recipes) {
    const r=recipes[id];
    const button=optionButton(pieces,'method','recipe',id,r.name,methodMark(id));
    if (!button.disabled) button.title=r.description;
  }
  trayNote(recipes[b.recipe].description);
  $('#continue').innerHTML='Settings'+icon('next');
}
function blockSettings(panel) {
  const b=state.blocks;
  for (const key of tracks[b.track].fields) {
    const group=document.createElement('fieldset');
    group.className='setting-group';
    group.innerHTML='<legend>'+fields[key]+'</legend>';
    for (const id of options(b,key)) {
      const option=optionButton(group,'model',key,id,labels[id],key==='backend' || key==='base'?logo(id):'');
      if (!option.disabled && key==='model' && checkpoints[id]) option.title=checkpoints[id];
    }
    panel.append(group);
  }
}
function inputSettings() {
  const panel=$('#settings');
  panel.replaceChildren();
  const fields=controls(state);
  if (state.blocks) blockSettings(panel);
  else if (state.models.length>1) {
    const selector=document.createElement('div');
    selector.className='choice-grid model-grid';
    for (const value of state.models) choice('model',value,value,'',drawing('network'),selector);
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
    const hint=state.preset?'':{episodes:state.params.separate?'Keep the task horizon consistent with the simulator. Supply split starts for training, validation and test.':state.goal==='reward'?'Match each episode ID to a label in labels.json.':
      'Use a compatible MuJoCo target with task.yaml and held-out starts.',
      demos:'For custom training data, use a folder with demos.jsonl or rr-demos/2. Validation and testing use GSM8K.',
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
  if (!state.blocks && !fields.length) {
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
  const single=!state.blocks && state.choices.length===1;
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
  $('#continue').disabled=!selected() || (tab==='settings' && (state.missing || controls(state).some(f=>!f.valid)));
  if(tab==='tasks') state.blocks?showData():showTasks();
  if(tab==='method' && state.blocks) showRecipes();
  else if(tab==='method') {
    pieces.className='choice-grid';
    for(const value of state.choices) {
      const {name,description}=methods[value];
      choice('method',value,name,description,methodMark(value),pieces);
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
  showPart(tab==='tasks' && (state.blocks || state.choices.length>1)?'method':'settings');
};
function legacyStack() {
  const {tasks,model,method}=state;
  const top=$('#task-block');
  top.classList.toggle('empty',!selected());
  top.innerHTML='<button class="block-edit" data-edit="tasks">'+icon('stack')+'<b>'+
    (tasks.length?(tasks.length===1?'Task':taskTitle(state)):'Add tasks')+'</b>'+icon('edit')+'</button>';
  if (tasks.length) {
    const strip=document.createElement('div');
    strip.className='picked'+(tasks.length===1?' single':'');
    for(const t of tasks) {
      const remove=btn('',()=>change(withTasks(tasks.filter(item=>item!==t)),'tasks',null,'tasks'),strip);
      remove.setAttribute('aria-label','Remove '+t.name);
      remove.title='Remove '+t.name;
      remove.innerHTML=preview(t)+(tasks.length===1?'<b>'+t.name+'</b>':'')+icon('close');
    }
    top.append(strip);
    strip.scrollLeft=strip.scrollWidth;
  }
  for(const [id,part,sym,title,value] of [
    ['method','method','flask',isEval(state)?'Evaluation':'Recipe',methods[method]?.name],
    ['model','settings','chip',modelLabel(),model],
  ]) $('#'+id+'-block').innerHTML='<button class="block-edit" data-edit="'+part+'">'+(id==='method' && method?methodMark(method):icon(sym))+
    '<span>'+title+'</span><b>'+(value||'Choose')+'</b>'+icon('edit')+'</button>';
  for(const b of $$('[data-edit]')) b.onclick=()=>showPart(b.dataset.edit);
  if (state.choices.length===1) {
    const fixed=$('#method-block button');
    fixed.disabled=true;
    fixed.querySelector('.line:last-child')?.remove();
  }
}
function renderStack() {
  const {tasks,counts,model,method}=state;
  const top=$('#task-block');
  const b=state.blocks;
  top.classList.toggle('empty',!selected());
  if (b) {
    const block=(id,part,symbol,rows)=>{
      const button=btn('',()=>showPart(part));
      button.dataset.edit=part;
      button.className='block-edit';
      const mark=id==='task'?dataLogo(b.data):id==='method'?methodMark(b.recipe):modelLogo(b.model)||logo(b.base);
      button.innerHTML=(mark||icon(symbol))+'<span class="brick-rows">'+rows.map(([label,value])=>
        '<span>'+label+'<b>'+value+'</b></span>').join('')+'</span>'+icon('edit');
      $('#'+id+'-block').replaceChildren(button);
    };
    const rows=[['Data',experienceTitle(state)]];
    if (b.data==='episodes') rows.push(['Tasks',tasks.length?taskTitle(state):'Choose tasks']);
    block('task','tasks','stack',rows);
    if (b.data==='episodes') $('#task-block button').onclick=()=>{showPart('tasks');$('#browse').click();};
    block('method','method','flask',[['Recipe',recipes[b.recipe].name]]);
    block('model','settings','chip',tracks[b.track].fields.map(key=>[fields[key],labels[b[key]]]));
  } else legacyStack();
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
  $('#announce').textContent=b?[tracks[b.track].name,experienceTitle(state),recipes[b.recipe].name,...tracks[b.track].fields.map(k=>labels[b[k]])].join(', '):selected()?[goals[state.goal],taskTitle(state),methods[method].name,model].join(', '):'Choose a task';
}

function publish() {
  result=state.missing?null:compile(state);
  const query=remember(state);
  $('#reset-btn').hidden=state.blocks && query===startingQueries[state.blocks.track];
  $('#launch-bar').hidden=!result;
  $('#launch-line').textContent=$('#primary-code').textContent=$('#export-text').textContent='';
  $('#view-framework').href='framework.html?'+query;
  $('#copy-recipe').disabled=!result;
  $('#preview').setAttribute('aria-disabled',!result);
  $('#continue').disabled=!selected() || (tab==='settings' && !result);
  const invalid=controls(state).find(f=>!f.valid);
  $('#status').hidden=!invalid && !state.missing;
  $('#status').textContent=state.missing?'Re-enter the input paths in Settings on this device.':!invalid?'':invalid.key==='obs'?
    'Separate signal names with commas.':'Enter a folder using letters, numbers, spaces, dots, slashes, _ or -.';
  if (!result) {
    $('.export-tabs').replaceChildren();
    $('#download').removeAttribute('href');
    $('#preview').removeAttribute('href');
    if (!selected()) $('#view-framework').removeAttribute('href');
    return;
  }
  $('#preview').href='guide.html?'+query+'#run';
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
  updateGoals(state);
  $('#workbench').classList.toggle('blocks',!!state.blocks);

  for(const b of $$('[data-part]')) b.disabled=b.dataset.part!=='tasks' && !selected();
  showShelf();
  renderStack();
  publish();
  if ($('#diagram')) drawFramework(state);
}
const updateGoals=goalPicker(track=>{
  const next=revise(library,state,'track',track);
  const last=recalled.get(track);
  const shared=state.blocks && tracks[track].data.includes(state.blocks.data);
  const backToEpisodes=track==='rl' && last?.blocks.data==='episodes' && state.blocks?.data==='efe';
  const restore=last && (!shared || backToEpisodes || (last.blocks.data===next.blocks.data && next.blocks.data!=='episodes'));
  if (restore && last.blocks.data===state.blocks?.data) {
    const params={...last.params};
    for (const key of ['root','splits']) {
      if (state.params[key]) params[key]=state.params[key];
      else delete params[key];
    }
    change({...last,params,missing:state.missing || last.missing},'tasks',null,'tasks');
  } else change(restore?last:next,'tasks',null,'tasks');
});
function addExample(key,name,s) {
  const button=btn('',()=>{
    $('#examples').close();
    change(s,'method',null,'tasks');
  },$('#example-list'));
  button.dataset.framework=key;
  const b=s.blocks;
  button.innerHTML=(exampleLogo(key)||methodMark(b?.recipe||s.method))+'<span><b>'+name+'</b>'+
    (b?tracks[b.track].name:goals[s.goal])+'</span>'+icon('next');
}
addExample('fast','Fast-RUA',assemble(library,defaults('sft')));
addExample('gsm','GSM8K · raw-SFT',assemble(library,defaults('sft','gsm')));
addExample('tinker','SkyRL · Tinker API',assemble(library,{track:'sft',data:'gsm',backend:'tinker'}));
addExample('neso-training','NESO · GRPO',assemble(library,{track:'rl',data:'spatial'}));
addExample('robowild','RoboWild · GRPO',assemble(library,defaults('rl','robowild')));
addExample('gepa','EFE · GEPA',assemble(library,defaults('harness')));
for(const [key,[name]] of Object.entries(examples)) addExample(key,key==='neso'?'NESO · Evaluation':name,fromSource(library,example(library,key)));
$('#undo-btn').onclick=()=>{
  if (!past.length) return;
  state=past.pop();source=selected()?.source || source;
  if(!selected()) tab='tasks';
  render();
};
$('#reset-btn').onclick=()=>change(assemble(library,defaults(activeTracks(state)[0])),'tasks',null,'tasks');
const readout = $('#map-readout');
if (readout) {
  const caption = readout.textContent;
  for (const part of $$('.task-map a')) {
    const show = () => { readout.textContent = part.getAttribute('aria-label'); };
    const reset = () => { readout.textContent = caption; };
    part.onpointerenter = part.onfocus = show;
    part.onpointerleave = part.onblur = reset;
  }
}

let filtered=[];
for (const name of new Set(envs.map(t=>t.suite))) $('#suite').add(new Option(name,name));
function showCatalog() {
  const q=$('#find').value.toLowerCase().trim(),suite=$('#suite').value;
  filtered=pool(library,state.blocks?'model':state.goal).filter(t=>t.suite && (!suite || t.suite===suite) &&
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
$('#add-all').onclick=()=>change(withTasks([...new Set([...state.tasks.filter(t=>t.suite),...filtered])]),'tasks');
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
    const b=state.blocks;
    const next=b?.track==='rl' && b.data==='episodes'?b:defaults('rl');
    change(assemble(library,{...next,tasks:selectTasks(state.tasks,task,true).map(t=>t.id)},state),'tasks',null,'tasks');
  };
  setupWall(demos, show);
}
if ($('#wall')) startWall();
render();
