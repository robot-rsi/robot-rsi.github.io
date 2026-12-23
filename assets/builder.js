import {logo,dataLogo,exampleLogo} from './logos.js?v=55';
import './shared.js?v=55';
import { makeLibrary, pool, compose, goals, methods, compatible, selectTasks, isEval } from './recipes.js?v=55';
import { compile,controls } from './compiler.js?v=55';
import { setupWall, stopClip } from './tasks.js?v=33';
import { $, $$, icon, loadEnvironments, setPressed, tile, methodMark, goalPicker, taskTitle, experienceTitle } from './components.js?v=55';
import { tracks,datasets,recipes,fields,labels,choicesFor,defaults,selectBlock,assemble,revise,modelName,activeTracks } from './blocks.js?v=55';
import { readBuild, remember, recipeQuery } from './state.js?v=55';
import {recipeExamples,projects,projectFor,featured} from './examples.js?v=55';
import { downloadLink, quickSetup } from './run.js?v=55';

const envs=await loadEnvironments();
const library=makeLibrary(envs);
const startingQueries=Object.fromEntries(Object.keys(tracks).map(track=>[track,recipeQuery(assemble(library,defaults(track)))]));
const past=[], recalled=new Map();
let state=readBuild(library);
let result,expanded=false;
const activeTask=t=>state.tasks.includes(t);
const selected=()=>state.tasks[0];
function btn(label,fn,into) {
  const b=document.createElement('button');
  b.textContent=label;
  b.onclick=fn;
  into?.append(b);
  return b;
}

function change(next,editing=false) {
  if (!next || next===state) return;
  if (state.blocks && !state.sample && state.tasks.length) recalled.set(state.blocks.track,state);
  past.push(state);
  if (past.length>80) past.shift();
  // Retain the exit route for edits within a project-specific example.
  if (editing && state.sample) next={...next,sample:state.sample};
  if (next.blocks?.data!==state.blocks?.data || next.method!==state.method) expanded=false;
  state=next;
  render();
}
function withTasks(tasks) {
  return state.blocks?revise(library,state,'tasks',tasks.map(t=>t.id)):compose(state.goal,tasks,state);
}
function taskButton(task) {
  const b=tile(task,true);
  b.onclick=()=>change(withTasks(selectTasks(state.tasks,task)),true);
  return b;
}
function checks() {
  for (const b of $$('#all-tasks .task-piece')) {
    const yes=state.tasks.some(t=>t.id===b.dataset.id);
    b.setAttribute('aria-pressed',yes);
    b.querySelector('.badge').innerHTML=icon(yes?'check':'add');
  }
  $('#done').textContent=state.tasks.length?'Done · '+taskTitle(state):'Done';
  $('#add-all').disabled=!filtered.some(t=>!activeTask(t));
  $('#add-all').textContent='Add all'+(filtered.length?' '+filtered.length:'');
}

// A selection rebuilds downstream rows from the same
// supported combinations that produce the run configuration.
function chip(group,key,value,label,active,apply,mark='') {
  const button=btn('',apply,group);
  button.className='module-option';
  button.dataset.block=key+'-'+value;
  button.setAttribute('aria-pressed',active);
  if (mark) button.innerHTML=mark;
  const name=document.createElement('span');
  name.textContent=label;
  button.append(name);
  button.disabled=!apply;
  return button;
}
function blockOptions(group,key,values=choicesFor(state.blocks,key)) {
  const b=state.blocks;
  for (const value of values) {
    const next=selectBlock(b,key,value,state.tasks);
    const name=key==='recipe'?recipes[value].name:key==='data'?datasets[value].name:key==='model'?modelName(b,value):labels[value];
    const art=key==='data'?dataLogo(value):key==='backend'?logo(value):key==='recipe' && b.track==='harness'?logo(value):'';
    const choose=()=>{
      if (b[key]===value) {
        if (value==='episodes') $('#browse').click();
        return;
      }
      change(assemble(library,next,state),true);
    };
    const button=chip(group,key,value,name,b[key]===value,next?choose:null,art);
    if (key==='recipe') button.title=recipes[value].description;
    if (key==='base' && value==='chat') button.title='Text-only worker, without tools';
  }
}
function setting(name) {
  const label=document.createElement('div');
  label.className='setting-name';
  label.textContent=name;
  const group=document.createElement('div');
  group.className='choices';
  group.setAttribute('role','group');
  group.setAttribute('aria-label',name);
  $('#settings').append(label,group);
  return group;
}
function standaloneOptions(group,key,values) {
  for (const id of values) {
    const label=key==='method'?methods[id].name:id;
    chip(group,key,id,label,state[key]===id,()=>{
      if(state[key]!==id) change(compose(state.goal,state.tasks,{...state,[key]:id}),true);
    });
  }
}
// Keep the selected dataset in view when collapsing the longer catalogs.
function foldData(group) {
  const options=[...group.children];
  if (options.length<=4) return;
  const active=options.find(b=>b.getAttribute('aria-pressed')==='true');
  const visible=new Set(options.slice(0,3));
  if (active && !visible.has(active)) {
    visible.delete(options[2]);
    visible.add(active);
  }
  const toggle=btn('',()=>{
    expanded=!expanded;
    update();
  },group);
  toggle.className='data-toggle';
  function update() {
    for (const b of options) b.hidden=!expanded && !visible.has(b);
    toggle.textContent=expanded?'Show less':'+'+(options.length-visible.size)+' more';
    toggle.setAttribute('aria-expanded',expanded);
  }
  update();
}
function renderOptions() {
  const b=state.blocks;
  const method=$('#method-options'),data=$('#data-options'),picked=$('#selected-tasks');
  const framework=b?.track==='harness';
  $('#method-label').textContent=framework?'Framework':isEval(state)?'Evaluation':'Method';
  const bases=$('#harness-options');
  const switchBase=framework && choicesFor(b,'base').length>1;
  $('#harness-row').hidden=!switchBase;
  for (const row of [method,data,picked,bases,$('#settings')]) row.replaceChildren();
  if (b) {
    blockOptions(method,'recipe');
    blockOptions(data,'data');
    if (switchBase) blockOptions(bases,'base');
    for(const key of tracks[b.track].fields) {
      if (switchBase && key==='base') continue;
      const values=choicesFor(b,key);
      if (values.length>1) blockOptions(setting(fields[key]),key,values);
    }
  } else {
    standaloneOptions(method,'method',state.choices);
    const compatibleData=pool(library,state.goal).filter(t=>!state.method || compatible(state.goal,[t]).includes(state.method));
    for (const task of compatibleData.filter(t=>!t.suite)) {
      chip(data,'data',task.id,task.name,activeTask(task),()=>change(withTasks([task]),true),dataLogo(task.id));
    }
    if (state.models.length>1) standaloneOptions(setting(isEval(state)?'Checkpoint':state.goal==='model'?'Model':'Agent'),'model',state.models);
  }
  if (b?.track!=='sft') foldData(data);
  const summary=b?[state.model,labels[b.backend] || (!switchBase && labels[b.base])]:[state.model];
  $('#settings-row').hidden=!$('#settings').children.length && !state.counts.length;
  $('#settings-summary').textContent=summary.filter(Boolean).join(' · ');
  const showTasks=b?b.data==='episodes':!!selected()?.suite || !selected();
  $('#browse').hidden=!showTasks;
  picked.hidden=!showTasks;
  if (showTasks) {
    const list=state.tasks;
    for (const t of list.slice(0,3)) {
      const task=btn(t.name,()=>$('#browse').click(),picked);
      task.title=t.suite+' · '+t.name;
      task.insertAdjacentHTML('beforeend',icon('edit'));
    }
    if (list.length>3) btn('+'+(list.length-3),()=>$('#browse').click(),picked);
    if (!list.length) btn('Select a task',()=>$('#browse').click(),picked);
  }
  checks();
}
function countersFor({counts}) {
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
}
// This is a readable projection of the chosen settings. Only compile()
// produces the downloadable YAML and the commands in the guide.
function renderPreview() {
  const b=state.blocks;
  const project=projects[projectFor(state)];
  const code=$('#yaml-preview');
  const lines=[];
  const row=(key,value,indent=0)=>{
    const line=document.createElement('span');
    line.className='yaml-line';
    const label=document.createElement('span');
    label.textContent=' '.repeat(indent)+(key?key+':':'-');
    line.append(label);
    if (value!=null) {
      const v=document.createElement('b');
      const str=String(value);
      v.textContent=' '+(typeof value==='number' || /^[a-zA-Z][\w. /+·-]*$/.test(str)?str:JSON.stringify(str));
      if (typeof value==='number') v.className='yaml-number';
      line.append(v);
    }
    lines.push(line);
  };
  if (!b) row('goal',goals[state.goal]);
  if (project && b?.track!=='harness' && b?.track!=='sft') row('project',project);
  const method=b?recipes[b.recipe].name:methods[state.method]?.name;
  row(b?.track==='harness'?'framework':isEval(state)?'evaluation':'method',method);
  row('data',b?datasets[b.data].name:experienceTitle(state));
  if (b?.recipe==='fast') row('auxiliary','VQA');
  if (b?.data==='episodes' || selected()?.suite) {
    if (state.tasks.length===1) row('task',state.tasks[0].id);
    else row('task_count',state.tasks.length);
  }
  if (b?.track==='sft') row('steps',1);
  if (b?.base) row('base_harness',labels[b.base]);
  if (state.model) row(isEval(state)?'checkpoint':'model',state.model);
  if (b?.backend) row('backend',labels[b.backend]);
  if (b?.proposer) row('proposer',labels[b.proposer]);
  for (const [name,n] of state.counts) row(name.toLowerCase().replaceAll(' ','_'),n);
  const custom=controls(state).filter(f=>f.valid && state.params[f.key]!==undefined);
  if (custom.length) {
    row('inputs');
    for (const field of custom) row(field.key,field.value,2);
  }
  const previous=code.querySelectorAll('.yaml-line');
  const output=document.createDocumentFragment();
  lines.forEach((line,i)=>{
    if (previous.length && previous[i]?.textContent!==line.textContent) line.classList.add('changed');
    if (i) output.append('\n');
    output.append(line);
  });
  code.replaceChildren(output);
  $('#announce').textContent=[project,method,experienceTitle(state),state.model].filter(Boolean).join(', ');
}
// Use the same pinned environment as the training guide, including older examples.
function showSetup() {
  const commands=quickSetup(state.tasks.length?state:assemble(library,defaults('rl')));
  const code=$('#setup-code');
  if (code.textContent===commands) return;
  code.replaceChildren();
  for (const [i,line] of commands.split('\n').entries()) {
    if (i) code.append('\n');
    const keyword=document.createElement('span');
    const word=line.match(/^\S+/)[0];
    keyword.textContent=word;
    const rest=line.slice(word.length);
    code.append(keyword,rest);
  }
}
function publish() {
  result=state.missing?null:compile(state);
  const query=remember(state);
  $('#reset-btn').hidden=!!state.sample || (state.blocks && query===startingQueries[state.blocks.track]);
  renderPreview();
  const sample=state.sample;
  const clear=$('#sample-clear');
  clear.hidden=!sample;
  if (sample) {
    clear.textContent=sample.name;
    clear.insertAdjacentHTML('beforeend',icon('close'));
    clear.setAttribute('aria-label','Exit '+sample.name+' and restore previous recipe');
  }
  $('#customize').setAttribute('aria-pressed',!sample);
  showExamples();
  for (const button of $$('#featured-examples [data-example]')) {
    button.setAttribute('aria-pressed',button.dataset.example===sample?.id);
  }
  showSetup();
  $('#export-text').textContent='';
  $('#view-framework').href=query?'framework.html?'+query+'#workflow':'framework.html#workflow';
  $('#view-yaml').disabled=!result;
  $('#preview').setAttribute('aria-disabled',!result);
  const invalid=controls(state).find(f=>!f.valid);
  $('#status').hidden=!invalid && !state.missing;
  $('#status').textContent=state.missing?'Re-enter the input paths in Settings on this device.':!invalid?'':invalid.key==='obs'?
    'Separate signal names with commas.':'Enter a folder using letters, numbers, spaces, dots, slashes, _ or -.';
  if (!result) {
    $('.export-tabs').replaceChildren();
    $('#download').removeAttribute('href');
    $('#preview').removeAttribute('href');
    return;
  }
  $('#preview').href='guide.html?'+query+'#run';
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
  const key=document.activeElement?.dataset.block;
  updateGoals(state);
  renderOptions();
  countersFor(state);
  publish();
  if (key) $$('#ingredients [data-block]').find(button=>button.dataset.block===key)?.focus({preventScroll:true});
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
    change({...last,params,missing:state.missing || last.missing});
  } else change(restore?last:next);
});
const samples=recipeExamples(library);
function focusBuilder() {
  if ($('#goal-picker').getBoundingClientRect().top<70) $('#build-recipe').scrollIntoView({block:'start'});
}
function exitSample() {
  if (state.sample) change(state.sample.previous);
  focusBuilder();
}
$('#sample-clear').onclick=exitSample;
$('#customize').onclick=()=>{
  // Detach the example while preserving its datasets, paths and run type.
  if (state.sample) change({...state,sample:null});
  $('#settings-row').open=true;
  focusBuilder();
};
function loadExample(sample) {
  if ($('#examples').open) $('#examples').close();
  if (sample.id && state.sample?.id===sample.id) return exitSample();
  const previous=state.sample?.previous||state;
  const name=projects[sample.project] || sample.name;
  expanded=false;
  $('#settings-row').open=false;
  change({...sample.state,sample:{id:sample.id,name,previous}});
  focusBuilder();
}
function showExamples() {
  const row=$('#featured-examples');
  const tracks=activeTracks(state);
  const track=tracks.includes('harness')?'harness':tracks[0];
  if (row.dataset.track===track) return;
  row.dataset.track=track;
  row.querySelectorAll('[data-example]').forEach(button=>button.remove());
  for (const [id,label,mark=id] of featured[track]) {
    const sample=samples.find(item=>item.id===id);
    const button=btn('',()=>loadExample(sample),row);
    button.dataset.example=id;
    button.title=sample.name;
    button.innerHTML=(exampleLogo(mark)||methodMark(sample.state.blocks?.recipe||sample.state.method))+label;
  }
}
const list=$('#example-list');
for (const [id,title] of Object.entries(projects)) {
  const group=document.createElement('section');
  group.className='example-group';
  group.dataset.project=id;
  group.setAttribute('aria-labelledby','project-'+id);
  group.innerHTML='<h4 id="project-'+id+'">'+exampleLogo(id)+title+'</h4>';
  if (id==='fast') group.querySelector('h4').insertAdjacentHTML('beforeend',
    '<a class="doc-link" href="coverage.html#configs?q=fastrua">Pipeline '+icon('out')+'</a>');
  list.append(group);
}
const other=document.createElement('div');
other.className='other-examples';
other.innerHTML='<h4>More examples</h4>';
list.append(other);
for (const sample of samples) {
  const {id,name,state:selection,mark,project,tracks:families}=sample;
  const group=project?list.querySelector('[data-project="'+project+'"]'):other;
  const button=btn('',()=>loadExample(sample),group);
  button.dataset.framework=id;
  button.dataset.track=families.join(' ');
  const art=project?'':exampleLogo(mark)||methodMark(selection.blocks?.recipe||selection.method);
  button.innerHTML=art+'<b>'+name+'</b>'+icon('next');
  if (project) button.setAttribute('aria-label',projects[project]+' · '+name);
}
const filters=$('#example-filters');
for (const [id,title] of Object.entries({all:'All',sft:'SFT',rl:'RL',harness:'Harness',artifact:'Artifact'})) {
  const choice=btn(title,()=>{
    setPressed('#example-filters button','filter',id);
    $('#example-list').scrollTop=0;
    for (const b of list.querySelectorAll('button')) b.hidden=id!=='all' && !b.dataset.track.split(' ').includes(id);
    for (const group of list.children) group.hidden=!group.querySelector('button:not([hidden])');
  },filters);
  choice.dataset.filter=id;
  choice.setAttribute('aria-pressed',id==='all');
}
// Personal examples use the same query round-trip as the guide. Custom
// paths stay in the existing per-tab input store and never go into a URL.
const savedPanel=$('#saved-examples'), savedButton=$('#my-examples-btn');
const saveForm=$('#save-example'), nameInput=saveForm.querySelector('input');
const savedKey='roborsi-examples';
let saved=new Map();
try {saved=new Map(JSON.parse(sessionStorage.getItem(savedKey)||'[]'));} catch {}
function showSaved(show) {
  savedPanel.hidden=!show;
  list.hidden=filters.hidden=show;
  savedButton.setAttribute('aria-expanded',show);
  savedButton.textContent=show?'All examples':'My examples';
  $('#example-title').textContent=show?'Saved in this tab':'Load Example';
  nameInput.setCustomValidity('');
  saveForm.reset();
  saveForm.hidden=!result;
  if (!show) return;
  const rows=$('#my-examples');
  rows.replaceChildren();
  for (const [name,query] of saved) {
    const row=document.createElement('div');
    const sample=readBuild(library,new URLSearchParams(query));
    const open=btn(name,()=>loadExample({name,state:sample}),row);
    open.className='link-btn';
    open.insertAdjacentHTML('afterbegin',icon('stack'));
    const remove=btn('',()=>{
      saved.delete(name);
      storeExamples();
      showSaved(true);
    },row);
    remove.className='icon-btn';
    remove.setAttribute('aria-label','Remove '+name);
    remove.innerHTML=icon('close');
    rows.append(row);
  }
  if (!result && !saved.size) rows.textContent='Choose a task to save your first recipe.';
}
function storeExamples() {
  try {sessionStorage.setItem(savedKey,JSON.stringify([...saved]));} catch {}
}
savedButton.onclick=()=>showSaved(savedPanel.hidden);
nameInput.oninput=()=>nameInput.setCustomValidity('');
saveForm.onsubmit=event=>{
  event.preventDefault();
  const name=nameInput.value.trim();
  if (!name || saved.has(name)) {
    nameInput.setCustomValidity(!name?'Enter a name.':'Choose a different name.');
    nameInput.reportValidity();
    return;
  }
  saved.set(name,recipeQuery(state));
  storeExamples();
  showSaved(true);
};
$('#examples').onclose=()=>{
  showSaved(false);
  filters.firstChild.click();
};
$('#undo-btn').onclick=()=>{
  if (!past.length) return;
  state=past.pop();
  render();
};
$('#reset-btn').onclick=()=>change(assemble(library,defaults(activeTracks(state)[0])));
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
  filtered=pool(library,state.blocks?'model':state.goal).filter(t=>t.suite && (state.blocks || !state.method || compatible(state.goal,[t]).includes(state.method)) && (!suite || t.suite===suite) &&
    [t.name,t.suite,t.id].join(' ').toLowerCase().includes(q));
  const all=$('#all-tasks');
  all.querySelectorAll('.task-piece').forEach(stopClip);
  all.replaceChildren(...filtered.map(taskButton));
  if (!filtered.length) all.textContent='No matching tasks.';
  all.scrollTop=0;
  checks();
}
$('#find').oninput=$('#suite').onchange=showCatalog;
$('#browse').onclick=()=>{$('#catalog').showModal();showCatalog();$('#find').focus();};
$('#catalog').onclose=()=>$$('#all-tasks .task-piece').forEach(stopClip);
$('#done').onclick=()=>$('#catalog').close();
$('#add-all').onclick=()=>change(withTasks([...new Set([...state.tasks.filter(t=>t.suite),...filtered])]),true);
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
    change(assemble(library,{...next,tasks:selectTasks(state.tasks,task,true).map(t=>t.id)},state));
  };
  setupWall(demos, show);
}
if ($('#wall')) startWall();
render();
