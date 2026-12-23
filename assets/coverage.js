import {dataLogo} from './logos.js?v=55';
import './shared.js?v=55';
import {add,link,taskUrl,tasks,configs,environmentName} from './directory.js?v=55';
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
  const repo='https://github.com/williamzhangNU/robo_rsi/tree/'+data.revision;
  const files=repo.replace('/tree/','/blob/');
  const bySplit=[0,1,2].map(index=>sum(Object.values(data.collections).map(info=>info.splits),index));
  const labels={suites:'Suite',scenes:'Scene',embodiments:'Embodiment',platforms:'Platform',robots:'Robot'};
  const sizes=items=>Object.values(items).reduce((n,group)=>n+sum(group.rows,-1),0);

  return function render(split,openId) {
    const groups=split?data.collections:data.library;
    const total=sizes(groups);
    for (const button of document.querySelectorAll('[data-scope]')) {
      button.setAttribute('aria-pressed',(button.dataset.scope==='splits')===split);
    }
    const header=document.createElement('div');
    header.className='counts headings';
    for (const title of ['Collection','Environments','Tasks']) add(header,'span',title);
    container.replaceChildren(header);
    for (const [key,info] of Object.entries(groups)) {
      const {rows}=info, size=sum(rows,-1);
      const id=key==='efe_rl-extra'?'efe_rl':key;
      const source=split && key==='efe'?'efe-default':key;
      const metadata=data.collections[id]||data.universe;
      const group=add(container,'details',null,'collection-count source-'+id);
      group.id=source;
      group.open=openId===source || (key==='efe' && openId==='simulators');
      const head=add(group,'summary',null,'counts');
      const title=add(head,'span',info.name);
      title.insertAdjacentHTML('afterbegin',dataLogo(id));
      const bar=add(title,'i',null,'task-share');
      bar.style.setProperty('--share',100*size/total+'%');
      bar.setAttribute('aria-hidden','true');
      add(head,'span',rows.length+' '+info.unit);
      add(head,'b',number(size));
      const body=add(group,'div',null,'count-body');
      if (split) {
        const [train,val,test]=info.splits;
        add(body,'p',train+' train · '+val+' validation · '+test+' test');
      } else if (key==='universe') {
        add(body,'p',number(size-metadata.heldout)+' training · '+number(metadata.heldout)+' held out');
      }
      const links=add(body,'div',null,'baseline-links');
      link(links,'Browse tasks',taskUrl(source));
      if (key==='universe') {
        link(links,'EFE-RL tasks',taskUrl('efe_rl',info.name));
      } else {
        if (key==='efe_rl-extra') link(links,'All '+number(sum(metadata.rows,-1))+' EFE-RL tasks',taskUrl(id));
        link(links,'Run configs','#configs?source='+id);
        link(links,'Setup',repo+'/benchmarks/'+id);
        if (split) link(links,'Split file',files+'/benchmarks/'+id+'/splits/splits.toml');
      }
      link(links,'Task definitions',metadata.url);
      table(body,info.name,[labels[info.unit],'Tasks'],rows.map(r=>[r[0],r.at(-1)]),source);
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
        table(detail,'Domains',['Domain','Tasks'],metadata.domains.map(row=>[row[0],row.at(-1)]));
      }
    }
    find('#settings-count').textContent=number(total);
    const note=find('#scope-note');
    note.hidden=!split;
    note.textContent=bySplit[0]+' training · '+bySplit[1]+' validation · '+bySplit[2]+' test';
    find('.inventory-foot a[download]').href='data/'+(split?'environment':'catalog')+'-counts.csv';
    find('.inventory-foot a:first-child').href=split?taskUrl('splits'):'#tasks';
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
    const id=['reference','efe-github','core','paper','efe-full'].includes(key)?'efe':
      key==='selected'?'efe-default':key==='native'?'evaluation':key;
    const split=['splits','efe-default','efe_rl'].includes(id);
    const collection=split || ['collections','catalog','simulators'].includes(id) || Object.hasOwn(data.library,id);
    const tool=Array.from(document.querySelectorAll('#capabilities article[id]')).find(card=>card.id===id);
    const page=collection?'collections':tool || id==='tools'?'tools':id==='configs'?'configs':'tasks';
    for (const panel of document.querySelectorAll('[data-panel]')) panel.hidden=panel.dataset.panel!==page;
    for (const a of document.querySelectorAll('.coverage-tabs a')) {
      if (a.hash==='#'+page) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
    window.scrollTo({top:0,behavior:'instant'});
    if (page==='configs') showConfigs(params);
    if (page==='collections') showInventory(split,id);
    if (page==='tasks') {
      showTasks ??= Promise.all([load('task-index.json?v=50'),load('robouniverse.json?v=50')])
        .then(([index,folders])=>tasks(data,index,media,folders));
      showTasks.then(display=>{
        if (location.hash.slice(1)===hash) display(params);
      }).catch(error=>{
        showTasks=undefined;
        console.error(error);
        if (location.hash.slice(1)===hash) find('#task-list').textContent='Could not load the task index.';
      });
    }
    const open=tool || (collection && (find('#simulators[open]') || find('.collection-count[open]')));
    if (open && open.getBoundingClientRect().top>innerHeight*.55) open.scrollIntoView({behavior:'instant'});
  }
  for (const button of document.querySelectorAll('[data-scope]')) {
    button.onclick=()=>{ location.hash=button.dataset.scope; };
  }
  window.addEventListener('hashchange',route);
  route();
}

async function load(file) {
  const response=await fetch('data/'+file);
  if (!response.ok) throw new Error('Could not load '+file);
  return response.json();
}

Promise.all([load('coverage.json?v=51'),load('environments.json?v=33')]).then(setup).catch(error=>{
  console.error(error);
  const message=add(find('#coverage'),'p','Could not load the task library. ');
  link(message,'Download task counts','data/catalog-counts.csv');
});
