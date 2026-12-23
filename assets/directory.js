import {makeLibrary, selectTasks} from './recipes.js?v=55';
import {recipeQuery, readBuild} from './state.js?v=55';
import {assemble,defaults} from './blocks.js?v=55';
import {icon} from './components.js?v=55';
import {install} from './run.js?v=55';
import {configName} from './config-names.js?v=51';

const find = selector => document.querySelector(selector);
const count = n => n.toLocaleString('en-US');
const clean = s => s.toLowerCase().replace(/[_./+· –-]/g,'');
const matches = (text,q) => q.toLowerCase().trim().split(/\s+/).every(word=>clean(text).includes(clean(word)));
const pageSize = 24;

export function add(parent, tag, text, className) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  parent.append(el);
  return el;
}

export function link(parent,text,url,cls='doc-link') {
  const external = url.startsWith('https://');
  const a = add(parent,'a',text,cls);
  a.href = url;
  if (external) {
    a.target = '_blank';
    a.rel = 'noopener';
  }
  add(a,'span',external?' ↗':' →','link-arrow').setAttribute('aria-hidden','true');
  return a;
}

export function taskUrl(source,env) {
  const params = new URLSearchParams();
  if (source) params.set('source',source);
  if (env) params.set('env',env);
  return '#tasks?'+params;
}

function remember(panel,values) {
  const params = new URLSearchParams();
  for (const [key,value] of Object.entries(values)) if (value) params.set(key,value);
  history.replaceState(null,'','#'+panel+(params.size?'?'+params:''));
}

function option(select,value) {
  select.value = value || '';
  if (select.selectedIndex<0) select.selectedIndex=0;
}

// Use the same display names in the task list, collection tables and recipe builder.
export function environmentName(raw) {
  if (raw==='MetaWorld+') return 'Meta-World';
  if (/^scene\d+$/.test(raw)) return 'Scene '+Number(raw.slice(5));
  if (/^FloorPlan\d+$/.test(raw)) return 'Floor plan '+raw.slice(9);
  if (raw.startsWith('libero_')) return 'LIBERO '+title(raw.slice(7));
  return title(raw.replaceAll('_',' '));
}

const title = text => text.charAt(0).toUpperCase()+text.slice(1);

function taskName(key,id,detail,path) {
  if (key==='embodiverse') return detail;
  if (key==='robowild') return 'Setup '+id+' · '+(detail==='franka_mobile'?'Franka Mobile':detail);
  if (key==='embodiedbench') return detail==='base'?'Base instruction':title(detail.replaceAll('_',' '));
  if (key==='efe_rl') {
    if (path.startsWith('robouniverse/')) return universeName(id);
    return title(id.replace(/-i00$/,'').replace(/-h(\d+)$/,' · House $1').replace(/-i(\d+)$/,' · Scene $1')
      .replace(/-([pt]\d+)$/,' · $1').replaceAll('-',' '));
  }
  if (key==='efe') {
    const suite=path.split('/')[0];
    const task=id.startsWith(suite+'-') ? id.slice(suite.length+1) : id;
    return title(task.replace(/-i\d+$/,'').replaceAll('-',' '));
  }
  const name=id.replaceAll('_',' ');
  if (key==='openrua') return title(name.replace(/^([A-Z ]+) SCENE(\d+) /,(_,room,n)=>room.toLowerCase()+' '+n+' · '))+' · '+detail;
  return title(name);
}

function universeName(id) {
  if (id.startsWith('agx8000__ep_')) return 'Episode '+id.slice(12,22);
  return title(id.slice(7).replaceAll('_',' '))+' · '+id.slice(0,6);
}

function universeTasks(info,folders) {
  const robots=new Map();
  for (const [folder,ids] of Object.entries(folders)) {
    const environment=info.robots[folder.split('/')[0]];
    if (!robots.has(environment)) robots.set(environment,[]);
    for (const id of ids) {
      const name=universeName(id);
      robots.get(environment).push({key:'universe',id,name,environment,hasPeers:true,
        url:info.base+folder+'/'+id+'.zip',search:[id,name,environment,info.name,'RoboVerse-10K'].join(' ')});
    }
  }
  return interleave([...robots.values()]);
}

// Show different environments on the first page, even when a single suite is much larger.
function interleave(groups) {
  const items=[];
  for (let i=0; i<Math.max(...groups.map(group=>group.length)); i++) {
    for (const group of groups) if (group[i]) items.push(group[i]);
  }
  return items;
}

function catalog(data,index,controls,folders) {
  const sort=new Intl.Collator('en',{numeric:true}).compare;
  const groups={};
  for (const [key,info] of Object.entries(data.collections)) {
    const {rows,base,controls:ids={},perturbations={}}=index[key];
    const names=new Map();
    const items=rows.map(([raw,id,detail,path])=>{
      const control=controls.get(ids[id]);
      const environment=environmentName(raw);
      const name=control?.name || taskName(key,id,detail,path);
      const label=environment+' / '+name;
      names.set(label,(names.get(label)||0)+1);
      return {key,id,path,environment,name,label,control,variants:perturbations[control?.id],url:base+path,
        search:[key,info.name,id,raw,environment,detail,name,control?.id,raw===data.universe.name?'RoboVerse-10K':''].join(' ')};
    });
    for (const t of items) {
      if (names.get(t.label)>1) {
        const match=t.id.match(/-i(\d+)$/);
        t.name+=' · '+(match?'Scene '+Number(match[1]):t.id);
      }
    }
    items.sort((a,b)=>(a.control?.order??Infinity)-(b.control?.order??Infinity) ||
      sort(a.environment,b.environment) || sort(a.name,b.name));
    const suites=new Map();
    for (const item of items) {
      if (!suites.has(item.environment)) suites.set(item.environment,[]);
      suites.get(item.environment).push(item);
    }
    for (const item of items) item.hasPeers=suites.get(item.environment).length>1;
    groups[key]=interleave([...suites.values()]);
  }
  const included=new Set(index.efe.included);
  const defaults={...groups,efe:groups.efe.filter(t=>included.has(t.id))};
  const universe=universeTasks(data.universe,folders);
  const original={
    efe:new Map(groups.efe.map(t=>[t.id,t])),
    universe:new Map(universe.map(t=>[t.id,t])),
  };
  // The same setting can have two source definitions. Keep both searchable.
  const additions=[];
  for (const port of groups.efe_rl) {
    const alias=index.efe_rl.aliases[port.path];
    if (!alias) {
      additions.push(port);
      continue;
    }
    const [source,id]=alias;
    const task=original[source].get(id);
    if (!task || task.port) throw new Error('Invalid EFE-RL mapping for '+id);
    task.port=port;
    port.original=task;
    task.search+=' '+port.search;
  }
  const lists={...groups,universe,'efe_rl-extra':additions,'efe-default':defaults.efe,
    splits:interleave(Object.values(defaults))};
  const all=Object.keys(data.library).map(key=>lists[key]);
  lists['']=interleave(all);
  for (const [key,info] of Object.entries(data.library)) {
    if (lists[key].length!==info.rows.reduce((n,row)=>n+row.at(-1),0)) throw Error('Incorrect size for '+key);
  }
  if (lists[''].filter(t=>t.control).length!==controls.size) throw Error('Incomplete task mapping');
  return lists;
}

export function tasks(data,index,media,folders) {
  const groups={...data.collections,universe:data.universe};
  const library=makeLibrary(media);
  const previous=readBuild(library);
  const recipe=previous.blocks?.track==='rl' && previous.blocks.data==='episodes'?
    previous.blocks:defaults('rl');
  const controls=new Map(library.filter(t=>t.kind==='env').map((t,order)=>[t.id,{...t,order}]));
  const lists=catalog(data,index,controls,folders);
  const source=find('#task-source'), env=find('#task-environment'), search=find('#task-search');
  const current=()=>lists[source.value];
  const list=find('#task-list'), summary=find('#source-summary');
  const back=find('#page-back'), next=find('#page-next');
  const addVisible=find('#add-visible');
  const tray=find('#selection'), build=find('#build-selection');
  let page=0, selected=[], results=[];

  const names=Object.fromEntries(Object.entries(data.library).map(([key,info])=>[key,info.name]));
  const splitNames={splits:'All default tasks','efe-default':'EFE',efe_rl:groups.efe_rl.name};
  for (const [label,items] of [['Task library',names],['Default splits',splitNames]]) {
    const section=add(source,'optgroup');
    section.label=label;
    for (const [key,name] of Object.entries(items)) {
      section.append(new Option(name+' ('+count(lists[key].length)+')',key));
    }
  }

  function environments(value) {
    env.replaceChildren(new Option('All environments',''));
    const names=new Map();
    for (const t of current()) {
      names.set(t.environment,(names.get(t.environment)||0)+1);
    }
    for (const [name,n] of [...names].sort(([a],[b])=>a.localeCompare(b,'en',{numeric:true}))) {
      env.add(new Option(name+' ('+n+')',name));
    }
    option(env,value?environmentName(value):'');
  }

  function sync() {
    for (const button of list.querySelectorAll('button[data-id]')) {
      const chosen=selected.includes(controls.get(button.dataset.id));
      button.setAttribute('aria-pressed',chosen);
      button.innerHTML=icon(chosen?'check':'add')+(chosen?'Added to recipe':'Add to recipe');
      button.closest('.catalog-task').classList.toggle('selected',chosen);
    }
    // A bulk action must include every matching task, across all pages.
    addVisible.hidden=results.length<2 || !results.every(t=>t.control);
    addVisible.disabled=results.every(t=>selected.includes(t.control));
    addVisible.textContent=addVisible.disabled?'All added':'Add all to recipe';
    tray.hidden=!selected.length;
    const chosen=tray.querySelector('.chosen');
    chosen.replaceChildren();
    const start=find('#coverage .sec-head a');
    start.href='builder.html';
    if (!selected.length) return;
    for (const t of selected.slice(-4)) {
      const remove=add(chosen,'button');
      remove.title='Remove '+t.name;
      remove.setAttribute('aria-label',remove.title);
      if (t.file) {
        const img=add(remove,'img');
        img.src='assets/media/'+t.file+'.jpg';
        img.alt='';
      } else remove.textContent=t.name[0];
      remove.onclick=()=>toggle(t);
    }
    find('#selected-count').textContent=selected.length+' selected';
    const selection=assemble(library,{...recipe,tasks:selected.map(t=>t.id)},previous);
    start.href=build.href='builder.html?'+recipeQuery(selection);
  }

  function toggle(task) {
    selected=selectTasks(selected,task);
    sync();
  }

  function row(t) {
    const item=add(list,'details',null,'catalog-task source-'+t.key);
    const head=add(item,'summary');
    add(head,'span',t.name,'task-name-label');
    add(head,'span',t.environment,'task-env');
    add(head,'span',groups[t.key].name,'task-family');
    add(head,'span',null,'disclosure').setAttribute('aria-hidden','true');

    const body=add(item,'div',null,'task-detail');
    const actions=add(body,'div',null,'task-actions');
    if (t.control) {
      const button=add(actions,'button',null,'add-task');
      button.dataset.id=t.control.id;
      button.onclick=()=>toggle(t.control);
    }
    let group=t.key;
    if (group==='efe_rl' && !t.original) group='efe_rl-extra';
    if (group==='efe' && source.value==='efe-default') group='efe-default';
    link(actions,t.key==='universe'?'Task archive':'Task definition',t.url,'doc-link task-link');
    const related=t.hasPeers && env.value!==t.environment?t.environment:'';
    link(actions,'Related tasks',taskUrl(group,related),'doc-link related-tasks');
    link(actions,'Collection details','#'+group,'doc-link collection-link');
    if (t.key!=='universe') link(actions,'Run configs','#configs?source='+t.key,'doc-link row-configs');
    if (t.port) {
      link(actions,'EFE-RL task',t.port.url);
      link(actions,'EFE-RL configs','#configs?source=efe_rl');
    }
    if (t.original) link(actions,'Original task',taskUrl(t.original.key)+'&q='+encodeURIComponent(t.original.id));
    if (t.variants) {
      const a=link(actions,'PEAR perturbations','builder.html?tasks=perturb','doc-link variation');
      a.title=t.variants.map(title).join(', ');
    }

    // The list stays text-only. Load a recording only while its details are open.
    if (t.control?.file) item.ontoggle=()=>{
      const video=body.querySelector('video');
      if (!item.open) {
        video?.pause();
        video?.remove();
      } else if (!video) {
        const demo=add(body,'video');
        demo.controls=true;
        demo.muted=true;
        demo.loop=true;
        demo.playsInline=true;
        demo.preload='none';
        demo.poster='assets/media/'+t.control.file+'.jpg';
        demo.src='assets/media/'+t.control.file+'.mp4';
        demo.setAttribute('aria-label',t.name+' demonstration');
        demo.onplay=()=>list.querySelectorAll('video').forEach(v=>{if (v!==demo) v.pause();});
      }
    };
  }

  function render(update=true) {
    const key=source.value, q=search.value.trim();
    results=current().filter(t=>(!env.value||t.environment===env.value) &&
      (!q||matches(t.search,q)));
    const total=results.length;
    page=Math.max(0,Math.min(page,Math.ceil(total/pageSize)-1));
    const first=page*pageSize, stop=Math.min(total,first+pageSize);
    if (update) remember('tasks',{source:key,env:env.value,q,page:page?page+1:''});
    find('#task-total').textContent=count(total);
    find('#task-unit').textContent=total===1?'task':'tasks';
    find('.task-head').hidden=!total;
    find('.paging').hidden=total<=pageSize;
    find('#task-range').textContent=total?count(first+1)+' – '+count(stop)+' of '+count(total):'';
    back.disabled=page===0;
    next.disabled=stop===total;
    summary.replaceChildren();
    if (key || q || env.value) link(summary,'Clear filters','#tasks');
    if (key) {
      const id=key==='efe-default'?'efe':key==='efe_rl-extra'?'efe_rl':key;
      link(summary,(names[key]||splitNames[key])+' details','#'+key);
      if (data.collections[id]) link(summary,'Run configs','#configs?source='+id);
      if (key==='efe_rl-extra') link(summary,'All '+count(lists.efe_rl.length)+' EFE-RL tasks',taskUrl('efe_rl'));
      if (key==='universe') link(summary,'EFE-RL tasks',taskUrl('efe_rl',data.universe.name));
    }
    list.querySelectorAll('video').forEach(video=>video.pause());
    list.replaceChildren();
    if (!total) add(list,'p','No matching tasks. Try a different scene or clear the filters.');
    for (const t of results.slice(first,stop)) row(t);
    sync();
  }
  function update() { page=0; render(); }
  function move(n) {
    page+=n;
    render();
    find('#task-filters').scrollIntoView({behavior:'instant'});
    list.querySelector('summary')?.focus({preventScroll:true});
  }
  back.onclick=()=>move(-1);
  next.onclick=()=>move(1);
  addVisible.onclick=()=>{
    selected=[...new Set([...selected,...results.map(t=>t.control).filter(Boolean)])];
    sync();
  };
  find('#clear-selection').onclick=()=>{ selected=[]; sync(); };
  source.onchange=()=>{environments('');update();};
  env.onchange=search.oninput=update;
  return params=>{
    let key=params.get('source');
    if (key==='efe-full') key='efe';
    option(source,key);
    environments(params.get('env'));
    search.value=params.get('q')||'';
    if (params.get('selected')) {
      selected=[...new Set(params.get('selected').split(',').map(id=>controls.get(id)).filter(Boolean))];
    }
    page=(parseInt(params.get('page'),10)||1)-1;
    render(false);
  };
}
const names = {
  fastrua:'Fast-RUA',efe:'Robot policies',liberosim:'LIBERO Sim',efe_rl:'EFE-RL evaluator',qa:'Reasoning',real_fr3_cube:'Franka FR3',
  aspire:'ASPIRE',autoresearch:'AutoResearch',circle_pack:'Circle Pack',enpire:'ENPIRE',neso:'Neso',
  pear:'PEAR',real2sim2real:'Real2Sim2Real',
};

export function configs(data) {
  const input=find('#config-search'), type=find('#config-type'), list=find('#config-list');
  const root='https://github.com/williamzhangNU/robo_rsi/blob/'+data.configRevision+'/';
  const summary=find('#config-source');
  let source='';
  function render(update=true) {
    const q=input.value.trim();
    if (update) remember('configs',{source,q,type:type.value});
    list.replaceChildren();
    summary.replaceChildren();
    if (source || q || type.value) link(summary,'Clear filters','#configs');
    const setup=install('','',false,data.configRevision);
    const commands=add(summary,'code',setup.clone+'\n'+setup.install);
    commands.id='config-setup';
    commands.hidden=true;
    const copy=add(summary,'button','Copy setup','link-btn');
    copy.insertAdjacentHTML('afterbegin',icon('copy'));
    copy.dataset.copy=commands.id;
    link(summary,'Source files',root+'docs/catalog.md');
    link(summary,'Training guide','guide.html#reference');
    let total=0;
    for (const [dir,files] of Object.entries(data.configs)) {
      const key=dir.split('/').at(-1);
      const groupKey=key.replace(/_baselines$/,'');
      const collection=(key.endsWith('_baselines') || key==='efe_rl') && data.collections[groupKey];
      const category=collection?'collections':dir.split('/')[0];
      if ((source && (!collection || groupKey!==source)) || (type.value && category!==type.value)) continue;
      const name=names[key] || collection.name;
      const hits=files.filter(file=>matches(name+' '+configName(key,file)+' '+dir+'/'+file,q));
      if (!hits.length) continue;
      const group=add(list,'section',null,'run-group');
      const head=add(group,'div',null,'run-heading');
      link(head,name,root+dir+'/README.md','run-name');
      if (collection || key==='efe') link(head,'View tasks',taskUrl(groupKey));
      const rows=add(group,'div',null,'run-files');
      for (const file of hits) {
        const path=dir+'/'+file;
        const row=add(rows,'div',null,'run-row');
        link(row,configName(key,file),root+path,'run-file');
        const buttons=add(row,'div',null,'run-actions');
        const preview=key==='efe_rl';
        const pipeline=key==='fastrua';
        const profile=pipeline?' --profile recipes/fastrua/profile.example.yaml':'';
        const extra=preview?` 'artifact.start={"artifact_type":"agent","agent_harness":{"class_name":"codex"}}'`:'';
        const actions=[['check',profile+' --explain'+extra]];
        if (pipeline) link(buttons,'Guide',root+dir+'/README.md','link-btn');
        else if (!preview) actions.push(['run',key==='efe_rl_baselines'?
          ' "loop.evaluator.root=${EFE_RL_HOME:?Set EFE_RL_HOME}/tasks" "profile.endpoints.policy=${MODEL_URL:?Set MODEL_URL}"':'']);
        for (const [action,flags] of actions) {
          const code=add(buttons,'code','python main.py '+path+flags);
          code.id=action+'-'+total;
          code.hidden=true;
          const copy=add(buttons,'button','Copy '+action,'link-btn');
          copy.insertAdjacentHTML('afterbegin',icon('copy'));
          copy.dataset.copy=code.id;
          copy.title='Copy '+action+' command';
          copy.setAttribute('aria-label','Copy '+action+' command for '+configName(key,file));
        }
        total++;
      }
    }
    find('#config-total').textContent=count(total);
    if (!total) add(list,'p','No matching files. Try a different name or clear the filters.');
  }
  input.oninput=()=>render();
  type.onchange=()=>{source='';render();};
  return params=>{
    const q=params.get('q')||'';
    const old=q.endsWith('_baselines')?q.slice(0,-10):'';
    const key=params.get('source')||old;
    source=Object.hasOwn(data.collections,key)?key:'';
    input.value=old && source?'':q;
    option(type,source?'collections':params.get('type'));
    render(false);
  };
}
