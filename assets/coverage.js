import {dataLogo} from './logos.js?v=45';
import './shared.js?v=33';
import {add,link,taskUrl,tasks,configs,environmentName} from './directory.js?v=46';
const find = selector => document.querySelector(selector);
const number = value => value.toLocaleString('en-US');
const sum = (rows, index) => rows.reduce((total,row)=>total + row.at(index), 0);
const container = find('#coverage-rows');

function table(parent, name, headings, rows, source) {
  const area=add(parent,'div',null,'count-scroll');
  area.setAttribute('role','region');
  area.setAttribute('aria-label',name);
  area.tabIndex=0;
  const grid=add(area,'table');
  const header=add(add(grid,'thead'),'tr');
  for (const title of headings) add(header,'th',title).scope='col';
  const body=add(grid,'tbody');
  for (const [label,total] of rows) {
    const tr=add(body,'tr');
    const rowName=add(tr,'th');
    rowName.scope='row';
    const env=environmentName(label);
    if (source) link(rowName,env,taskUrl(source,env),'env-link');
    else rowName.textContent=label;
    add(tr,'td',number(total));
  }
}

function inventory(data) {
  const all=Object.entries(data.collections);
  const repo='https://github.com/williamzhangNU/robo_rsi/tree/'+data.revision;
  const files=repo.replace('/tree/','/blob/');
  const bySplit=[0,1,2].map(index=>sum(all.map(([,info])=>info.splits),index));
  const labels={efe:'Suite',robowild:'Scene',embodiedbench:'Scene',embodiverse:'Embodiment',ale:'Platform',openrua:'Suite'};

  return function render(split,openId) {
    const total=all.reduce((n,[,info])=>n+sum(split?info.rows:info.catalog,-1),0);
    for (const button of document.querySelectorAll('[data-scope]')) {
      button.setAttribute('aria-pressed',(button.dataset.scope==='splits')===split);
    }
    const header=document.createElement('div');
    header.className='counts headings';
    for (const title of ['Collection','Environments','Tasks']) add(header,'span',title);
    container.replaceChildren(header);
    for (const [key,info] of all) {
      const rows=split?info.rows:info.catalog;
      const size=sum(rows,-1);
      const group=add(container,'details',null,'collection-count source-'+key);
      group.id=key;
      group.open=openId===key || (key==='efe' && openId==='simulators');
      const head=add(group,'summary',null,'counts');
      const title=add(head,'span',info.name);
      title.insertAdjacentHTML('afterbegin',dataLogo(key));
      const bar=add(title,'i',null,'task-share');
      bar.style.setProperty('--share',100*size/total+'%');
      bar.setAttribute('aria-hidden','true');
      add(head,'span',rows.length+' '+info.unit);
      add(head,'b',number(size));
      const body=add(group,'div',null,'count-body');
      if (split) {
        const [train,val,test]=info.splits;
        add(body,'p',train+' train · '+val+' validation · '+test+' test');
      }
      const links=add(body,'div',null,'baseline-links');
      if (!split) link(links,'Browse tasks',taskUrl(key));
      link(links,'Run configs','#configs?source='+key);
      link(links,'Setup',repo+'/benchmarks/'+key);
      link(links,'Task definitions',info.url);
      if (split) link(links,'Split file',files+'/benchmarks/'+key+'/splits/splits.toml');
      table(body,info.name,[labels[key],'Tasks'],rows.map(r=>[r[0],r.at(-1)]),split?null:key);
      if (key==='efe' && !split) {
        const detail=add(body,'details');
        detail.id='simulators';
        detail.open=openId==='simulators';
        add(detail,'summary','Simulators');
        const counts=data.efeReference.simulators.map(row=>[row[0],row[1]]);
        table(detail,'Simulators',['Simulator','Tasks'],counts);
      }
      if (key==='embodiverse') {
        const detail=add(body,'details');
        add(detail,'summary','Domains');
        table(detail,'Domains',['Domain','Tasks'],info.domains.map(row=>[row[0],row.at(-1)]));
      }
    }
    find('#settings-count').textContent=number(total);
    const note=find('#scope-note');
    note.hidden=!split;
    note.textContent=split?bySplit[0]+' training · '+bySplit[1]+' validation · '+bySplit[2]+' test':'';
    find('.inventory-foot a[download]').href='data/'+(split?'environment-counts':'catalog-counts')+'.csv';
  };
}

function setup([data,media]) {
  const showInventory=inventory(data);
  const showConfigs=configs(data);
  let showTasks;
  function route() {
    document.querySelectorAll('#task-list video').forEach(video=>video.pause());
    const hash=location.hash.slice(1);
    const [key,query]=hash.split('?');
    const params=new URLSearchParams(query);
    if (key==='goals') return location.replace('builder.html');
    // Older links to the EFE comparison or hardware settings still reach their collection.
    const id=['reference','efe-github','core','paper','selected'].includes(key)?'efe':key==='native'?'evaluation':key;
    const collection=['collections','catalog','splits','simulators'].includes(id) || Object.hasOwn(data.collections,id);
    const tool=Array.from(document.querySelectorAll('#capabilities article[id]')).find(card=>card.id===id);
    const page=collection?'collections':tool || id==='tools'?'tools':id==='configs'?'configs':'tasks';
    for (const panel of document.querySelectorAll('[data-panel]')) panel.hidden=panel.dataset.panel!==page;
    for (const a of document.querySelectorAll('.coverage-tabs a')) {
      if (a.hash==='#'+page) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
    window.scrollTo({top:0,behavior:'instant'});
    if (page==='configs') showConfigs(params);
    if (page==='collections') showInventory(id==='splits',id);
    if (page==='tasks') {
      showTasks ??= load('task-index.json?v=40').then(index=>tasks(data,index,media));
      showTasks.then(display=>{if (location.hash.slice(1)===hash) display(params);})
        .catch(error=>{
          console.error(error);
          find('#task-list').textContent='Could not load the task index.';
        });
    }
    const open=tool || (collection && (find('#simulators[open]') || find('.collection-count[open]')));
    if (open && open.getBoundingClientRect().top>innerHeight*.55) open.scrollIntoView({behavior:'instant'});
  }
  for (const button of document.querySelectorAll('[data-scope]')) {
    button.onclick=()=>{ location.hash=button.dataset.scope==='catalog'?'collections':'splits'; };
  }
  window.addEventListener('hashchange',route);
  route();
}

async function load(file) {
  const response=await fetch('data/'+file);
  if (!response.ok) throw new Error('Could not load '+file);
  return response.json();
}

Promise.all([load('coverage.json?v=40'),load('environments.json?v=33')]).then(setup).catch(error=>{
  console.error(error);
  const message=add(find('#coverage'),'p','Could not load the task library. ');
  link(message,'Download task counts','data/catalog-counts.csv');
});
