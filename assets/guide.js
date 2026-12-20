import './shared.js?v=33';
import { $, $$, icon, loadEnvironments, drawing, taskTitle, preview } from './components.js?v=33';
import { makeLibrary, methods, goals, isEval, examples, example } from './recipes.js?v=33';
import { revision } from './catalog.js?v=33';
import { readRecipe,recipeQuery } from './state.js?v=33';
import { compile } from './compiler.js?v=33';
import { downloadLink, install, inspect, sourceUrl, plan } from './run.js?v=33';

const library=makeLibrary(await loadEnvironments());
const state=readRecipe(library);
const query=recipeQuery(state);
const main=$('#instructions'),rail=$('.guide-rail');
let commands=0;
function block(parent,tag,cls,content) {
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(content) node.textContent=content;
  parent.append(node);
  return node;
}
function link(parent,label,href,cls='doc-link') {
  const el=block(parent,'a',cls,label);
  el.href=href;
  return el;
}
function code(parent,text,title='Copy command') {
  const row=block(parent,'div','terminal');
  // Keep literal YAML and heredocs unchanged. Only break generated shell
  // options outside quoted paths so long commands remain easy to follow.
  const pretty = title==='Copy preparation commands' || title==='Copy server command';
  if (pretty) text=text.split('\n').map(line=>{
    if (line.length<76) return line;
    return line.replace(/'[^']*'|"[^"]*"| --(?=[a-z])/g, match=>match===' --' ? ' '+String.fromCharCode(92)+'\n  --' : match);
  }).join('\n');
  const content=block(row,'code','',text);
  content.id='command-'+commands++;
  const b=block(row,'button','icon-btn');
  b.innerHTML=icon('copy'); b.title=title;
  b.setAttribute('aria-label',title);
  b.dataset.copy=content.id;
  return row;
}
function step(title,description) {
  const section=block(main,'div','lesson');
  block(section,'h3','',title);
  if(description) block(section,'p','',description);
  return section;
}
function extra(parent,title,text) {
  const details=block(parent,'details');
  block(details,'summary','',title);
  if (text) code(details,text);
  return details;
}
function setup(p) {
  const section=step('Install RoboRSI','Start in the repository root on Linux with uv installed.');
  extra(section,'New checkout · GitHub access required',p.clone);
  code(section,p.install);
  if(p.build) code(section,p.build,'Copy image build command');
}
function firstRun() {
  setup(install());
  const check=step('Check the example','Read the resolved configuration without starting a trial.');
  code(check,'cd examples/minimal\nruainfra run --config run.yaml --explain');
  const run=step('Run four rounds','This local example runs in the current process without isolation.');
  code(run,'ruainfra run --config run.yaml');
  const results=step('Inspect the result','Find the chosen version in summary.json or print the version graph.');
  code(results,inspect('runs'));
  const pane=block(rail,'div','guide-tile');
  block(pane,'h2','','A first loop');
  block(pane,'div','local-label','CPU only · No API key');
  block(pane,'p','','One number, four rounds. The gate keeps the version closest to 7.');
  const plot=block(pane,'div','trace');
  plot.setAttribute('role','group');
  plot.setAttribute('aria-label','Example validation scores by round');
  const detail=block(pane,'div','score');
  const values=[0,2,4,6,4];
  values.forEach((val,i)=>{
    const b=block(plot,'button');
    b.style.setProperty('--height',20+val*10+'px');
    b.innerHTML='<b>−'+(7-val)+'</b><i></i><span>'+(i||'Start')+'</span>';
    b.setAttribute('aria-label','Round '+i+', score '+(val-7));
    b.onclick=()=>{
      for (const btn of plot.children) btn.setAttribute('aria-pressed',btn===b);
      detail.innerHTML='<b>'+(i===0?'Baseline':'Round '+i)+'</b><span>Value '+val+'</span><strong>'+
        (i===4?'Rejected':i===3?'Best score':i?'Accepted':'Initial')+'</strong>';
    };
    if (i===3) b.click();
  });
  link(pane,'View example source ↗',sourceUrl('examples/minimal/run.yaml'));
  link(rail,'Run my recipe →','#run','btn primary');
}
function recipeRun() {
  const result=state.missing?null:compile(state);
  if (!result) {
    step('Confirm your input paths','Custom paths stay in the tab where you entered them. Re-enter them in Settings to continue.');
    link(main,'Open builder →','builder.html?'+query,'btn primary');
    return;
  }
  const p=plan(state);
  const pane=block(rail,'div','guide-tile');
  block(pane,'h2','',goals[state.goal]);
  const recipe=block(pane,'div','mini-stack');
  for (const [label,visual] of [[taskTitle(state),preview(state.tasks[0])],[methods[state.method].name,icon('flask')],[state.model,icon('chip')]]) {
    const el=block(recipe,'div','');
    el.innerHTML=visual;
    block(el,'b','',label);
  }
  block(pane,'p','',state.counts.map(([label,n])=>label+' × '+n).join(' · '));
  link(pane,'Edit recipe →','builder.html?'+query,'btn');
  const needs=block(rail,'div','requirements');
  block(needs,'h3','','Requirements');
  for(const r of p.needs) {
    const el=block(needs,'div','requirement');
    el.innerHTML=icon('check');
    block(el,'span','',r);
  }
  for (const f of result.files) link(needs,f.file.split('/').pop()+' ↗',sourceUrl(f.file));
  if (state.method==='titan') link(needs,'TorchTitan setup ↗',sourceUrl('ruainfra/improver/torchtitan/README.md'));
  if (p.needs.includes('SkyRL')) link(needs,'SkyRL setup ↗',sourceUrl('ruainfra/improver/skyrl/README.md'));
  if (!p.project && state.tasks[0].kind==='harbor') {
    const task=state.tasks[0];
    const folder=task.id==='my-harbor'?state.runs[0].file.split('/').slice(0,-1).join('/'):'benchmarks/'+task.base.split('/')[0];
    link(needs,'Harbor setup ↗',sourceUrl(folder+'/README.md'));
  }
  if (p.project) link(needs,'Data preparation ↗',sourceUrl(p.project+'/README.md'));
  setup(p);
  if (p.notes.length || p.commands.length || Object.keys(p.paths).length) {
    const prep=step('Prepare inputs');
    for(const text of p.notes) block(prep,'p','',text);
    if (p.project) link(prep,'Data preparation ↗',sourceUrl(p.project+'/README.md'),'doc-link mobile-link');
    if (Object.keys(p.paths).length) {
      const details=extra(prep,'Input paths');
      details.open=state.tasks[0].source==='own';
      const list=block(details,'dl','path-list');
      for (const [k,v] of Object.entries(p.paths)) {
        block(list,'dt','',k);block(list,'dd','',v);
      }
    }
    if (p.commands.length) code(prep,p.commands.join('\n'),'Copy preparation commands');
  }
  if (p.serve) {
    const section=step('Start the model server','Run vLLM in a separate terminal on the same GPU host.');
    code(section,p.serve,'Copy server command');
    block(section,'p','','Back in your training terminal');
    code(section,p.connect);
  }
  const save=step(result.files.length>1?'Save both files':'Save the recipe','Place the YAML in the repository root.');
  for (const f of result.files) {
    const row=block(save,'div','yaml-row');
    const a=block(row,'a','btn');
    a.innerHTML=icon('down')+'<span></span>';
    downloadLink(a,f);
    const toggle=extra(row,'View YAML');
    code(toggle,f.yaml,'Copy '+f.name);
  }
  if (result.files.length>1) block(save,'p','','Run the harness first. The model run reads its published version from the registry.');
  const start=step(isEval(state)?'Check and evaluate':state.goal==='model'?'Check and train':'Check and run','The first command checks configuration only. The next starts the run.');
  code(start,result.check,'Copy check command');
  code(start,result.run,'Copy run command');
  extra(start,'Write YAML and run in one command',result.command);
  const final=step('Inspect the result','Read the latest run graph and follow each gate decision.');
  code(final,inspect(result.files.at(-1).results));
}
function reference() {
  const nav=block(rail,'div','guide-tile resources');
  block(nav,'h2','','Source files');
  for (const [title,file] of [['YAML reference','config-reference'],['Write a task','writing-a-task'],['Agent interfaces','agent-interface-injection'],['Data isolation','anti-leakage']]) {
    link(nav,title+' ↗',sourceUrl('docs/user-guide/'+file+'.md'));
  }
  link(nav,'TorchTitan RL & SFT ↗',sourceUrl('ruainfra/improver/torchtitan/README.md'));
  block(nav,'p','rev','Revision '+revision.slice(0,9));
  link(rail,'Build a recipe →','builder.html','btn primary');
  const loops=step('How a loop works');
  const flow=block(loops,'div','loop-cards');
  for(const [art,title,caption] of [['episodes','Evaluate','Score the current version.'],['loop','Improve','Use training feedback.'],['verify','Gate','Select by validation.']]) {
    const cell=block(flow,'div');
    cell.innerHTML=drawing(art);
    block(cell,'b','',title);block(cell,'p','',caption);
  }
  const config=step('Configure a run','Each v2 file defines one loop. A file link inherits the base config. Each section you override replaces that whole section.');
  code(config,'ruainfra list tasks\nruainfra list blocks\nruainfra list plugins');
  for(const [name,desc] of [
    ['run · inputs','Set the backend, model gateway and read-only data. Relative paths start at the file that declares them.'],
    ['artifact · improver','Choose the starting version and the method that proposes a candidate.'],
    ['dataset · evaluator · test_evaluator','Choose samples, scoring and the optional final test.'],
    ['loop · gate','Set maximum rounds, the acceptance rule and optional publication to HEAD.']
  ]) block(extra(config,name),'p','',desc);
  const recipes=step('Recipe examples');
  const cards=block(recipes,'div','example-links');
  for(const key of Object.keys(examples)) link(cards,examples[key][0]+' →','builder.html?'+recipeQuery(example(library,key)));
  const catalog=extra(recipes,'All source configurations');
  const pattern=block(catalog,'input');
  pattern.type='search';pattern.placeholder='Find a configuration';
  pattern.setAttribute('aria-label',pattern.placeholder);
  const list=block(catalog,'div','config-list');
  fetch('data/configs.json?v=33').then(r=>r.json()).then(groups=>{
    const files=Object.entries(groups).flatMap(([key,files])=>files.map(file=>{
      const dir=Object.hasOwn(examples,key)?'recipes/experimental/':'benchmarks/';
      return dir+key+'/'+file;
    }));
    pattern.oninput=()=>{
      const q=pattern.value.toLowerCase().trim();
      list.replaceChildren();
      for(const file of files.filter(f=>f.toLowerCase().includes(q))) {
        const item=extra(list,file);
        link(item,'View source ↗',sourceUrl(file));
        code(item,'ruainfra run --config '+file+' --explain');
      }
      if (!list.children.length) list.textContent='No matching configurations.';
    };
    pattern.oninput();
  }).catch(()=>{list.textContent='Could not load source configurations.';});
  const folders=step('Harbor task splits');
  const selects=block(folders,'div','split-selects');
  const name=block(selects,'select'),split=block(selects,'select'),search=block(folders,'input');
  search.placeholder='Filter task IDs';search.type='search';search.setAttribute('aria-label',search.placeholder);
  name.setAttribute('aria-label','Task collection');split.setAttribute('aria-label','Split');
  const ids=block(folders,'div','split-list');
  fetch('data/splits.json?v=33').then(r=>r.json()).then(data=>{
    for (const key of Object.keys(data)) name.add(new Option(({efe:'EFE',openrua:'OpenRUA',embodiedbench:'EmbodiedBench'})[key]||key,key));
    function render() {
      const items=data[name.value][split.value].filter(x=>x.toLowerCase().includes(search.value.toLowerCase()));
      ids.replaceChildren();
      items.forEach(item=>block(ids,'code','',item));
      if (!items.length) ids.textContent='No matching tasks.';
    }
    name.onchange=()=>{
      split.replaceChildren();
      Object.entries(data[name.value]).forEach(([key,items])=>split.add(new Option(key+' · '+items.length,key)));
      render();
    };
    split.onchange=search.oninput=render;
    name.onchange();
  }).catch(()=>{ids.textContent='Could not load task splits.';});
}
function render() {
  const key=location.hash.slice(1);
  const page=key==='run'?'run':['framework','recipes','reference','tasks','benchmarks'].includes(key)?'reference':'quickstart';
  for(const a of $$('.manual-tabs a')) {
    if (a.hash==='#'+page) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  commands=0;
  main.replaceChildren();
  rail.replaceChildren();
  ({quickstart:firstRun,run:recipeRun,reference})[page]();
  window.scrollTo({top:0,behavior:'instant'});
}
addEventListener('hashchange',render);
render();
