import {projects,projectFor,recipeExamples} from './examples.js?v=55';
import {logo,dataLogo,modelLogo} from './logos.js?v=55';
import './shared.js?v=55';
import { $, $$, icon, loadEnvironments, drawing, methodMark, experienceTitle, preview } from './components.js?v=55';
import { makeLibrary, methods, goals, isEval } from './recipes.js?v=55';
import { tracks,recipes,labels } from './blocks.js?v=55';
import { readBuild,recipeQuery } from './state.js?v=55';
import { compile } from './compiler.js?v=55';
import { downloadLink, install, inspect, sourceUrl, plan } from './run.js?v=55';

const library=makeLibrary(await loadEnvironments());
const state=readBuild(library);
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
  const section=step('Install RoboRSI',p.installNote);
  const checkout=block(section,'div','checkout-links');
  const clone=block(checkout,'code','',p.clone);
  clone.id='checkout-commands';
  clone.hidden=true;
  const copy=block(checkout,'button','link-btn','Copy checkout commands');
  copy.insertAdjacentHTML('afterbegin',icon('copy'));
  copy.dataset.copy=clone.id;
  link(checkout,'Matching source ↗',sourceUrl('README.md',p.revision));
  if (p.trainer) link(section,'SkyRL setup ↗',p.trainer);
  if (p.quickstart) link(section,'Fast-RUA setup · Steps 1–8 ↗',sourceUrl(p.quickstart,p.revision));
  code(section,p.install);
  if(p.build) code(section,p.build,'Copy image build command');
}
function firstRun() {
  setup(install());
  const check=step('Check the example');
  code(check,'cd examples/minimal\nruainfra run --config run.yaml --explain');
  const run=step('Run four rounds','This local example runs in the current process without isolation.');
  code(run,'ruainfra run --config run.yaml');
  const results=step('Inspect the result');
  code(results,inspect('runs'));
  const pane=block(rail,'div','guide-tile');
  const heading=block(pane,'h2','','A first loop');
  const source=link(heading,'',sourceUrl('examples/minimal/run.yaml'),'icon-btn');
  source.title='View example on GitHub';
  source.setAttribute('aria-label',source.title);
  source.innerHTML='<svg aria-hidden="true"><use href="#github"/></svg>';
  const plot=block(pane,'div','trace');
  plot.setAttribute('role','group');
  plot.setAttribute('aria-label','Validation scores by round. The value closest to 7 wins.');
  const detail=block(pane,'div','score');
  detail.setAttribute('aria-live','polite');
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
  link(rail,'Run my recipe →','#run','btn primary');
}
function recipeRun() {
  const result=compile(state);
  if (!state.tasks.length) {
    step('Finish your recipe','Choose one or more tasks to continue.');
    link(main,'Open builder →','builder.html?'+query,'btn primary');
    return;
  }
  if (!result) {
    step('Confirm your input paths','Custom paths stay in the tab where you entered them. Re-enter them in Settings to continue.');
    link(main,'Open builder →','builder.html?'+query,'btn primary');
    return;
  }
  const p=plan(state);
  const pane=block(rail,'div','guide-tile');
  const b=state.blocks;
  block(pane,'h2','',projects[projectFor(state)] || (b?tracks[b.track].name:goals[state.goal]));
  const recipe=block(pane,'div','mini-stack');
  const experience=b?.data==='episodes'?(state.tasks.length>1?state.tasks.length+' EFE tasks':
    state.tasks[0].suite+' · '+state.tasks[0].name):experienceTitle(state);
  const model=b?[...new Set(tracks[b.track].fields.map(k=>k==='model'?state.model:labels[b[k]]))].join(' · '):state.model;
  const method=b?recipes[b.recipe].name:methods[state.method].name;
  const stack=[[experience,dataLogo(b?.data)||preview(state.tasks[0])],
    [method,methodMark(b?.recipe||state.method)],[model,modelLogo(b?.model)||logo(b?.base)||icon('chip')]];
  for (const [label,visual] of stack) {
    const el=block(recipe,'div','');
    el.innerHTML=visual;
    block(el,'b','',label);
  }
  if (state.counts.length) block(pane,'p','',state.counts.map(([label,n])=>label+' × '+n).join(' · '));
  link(pane,'Edit recipe →','builder.html?'+query,'btn');
  const needs=block(rail,'div','requirements');
  block(needs,'h3','','Requirements');
  for(const r of p.needs) {
    const el=block(needs,'div','requirement');
    el.innerHTML=icon('check');
    block(el,'span','',r);
  }
  for (const f of result.files) link(needs,f.file.split('/').pop()+' ↗',sourceUrl(f.file,p.revision));
  if (b?.backend==='titan') link(needs,'TorchTitan setup ↗',
    sourceUrl(p.revision?'ruainfra/improver/trainer/torchtitan/README.md':'ruainfra/improver/torchtitan/README.md',p.revision));
  if (p.needs.includes('SkyRL')) link(needs,'SkyRL setup ↗',sourceUrl(p.quickstart?'ruainfra/trainer/skyrl/README.md':p.revision?'ruainfra/improver/trainer/skyrl/README.md':'ruainfra/improver/skyrl/README.md',p.revision));
  if (!p.project && state.tasks[0].kind==='harbor') {
    const task=state.tasks[0];
    const folder=task.id==='my-harbor'?state.runs[0].file.split('/').slice(0,-1).join('/'):'benchmarks/'+task.base.split('/')[0];
    link(needs,'Harbor setup ↗',sourceUrl(folder+'/README.md'));
  }
  if (p.project) link(needs,'Data preparation ↗',sourceUrl(p.project+'/README.md',p.revision));
  setup(p);
  if (p.notes.length || p.commands.length || Object.keys(p.paths).length) {
    const prep=step('Prepare inputs');
    for(const text of p.notes) block(prep,'p','',text);
    if (p.project) link(prep,'Data preparation ↗',sourceUrl(p.project+'/README.md',p.revision),'doc-link mobile-link');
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
    const section=step('Start the model server',p.serverNote || 'Run vLLM in a separate terminal on the same GPU host.');
    code(section,p.serve,'Copy server command');
    if (p.connect) {
      block(section,'p','','Back in your training terminal');
      code(section,p.connect);
    }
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
  if (state.preset?.cli) {
    const summary=step('Inspect the result');
    code(summary,'latest=$(ls -dt '+result.files[0].results+'/run-*/ | head -n 1)\ncat "$latest/summary.json"');
    return;
  }
  const final=step('Inspect the result');
  code(final,inspect(result.files.at(-1).results));
}
function reference() {
  const nav=block(rail,'div','guide-tile resources');
  block(nav,'h2','','Source files');
  for (const [title,file] of [['YAML reference','config-reference'],['Write a task','writing-a-task'],['Agent interfaces','agent-interface-injection'],['Data isolation','anti-leakage']]) {
    link(nav,title+' ↗',sourceUrl('docs/user-guide/'+file+'.md'));
  }
  link(nav,'TorchTitan RL & SFT ↗',sourceUrl('ruainfra/improver/torchtitan/README.md'));
  link(nav,'Run configs →','coverage.html#configs');
  link(nav,'Task collections →','coverage.html#collections');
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
  const samples=recipeExamples(library);
  for (const [id,title] of [...Object.entries(projects),[undefined,'More examples']]) {
    const cards=block(extra(recipes,title),'div','example-links');
    for (const sample of samples.filter(row=>row.project===id))
      link(cards,sample.name+' →','builder.html?'+recipeQuery(sample.state));
  }
  const tasks=step('Tasks and data');
  const links=block(tasks,'div','example-links');
  link(links,'Explore tasks →','coverage.html#tasks');
  link(links,'Training data →','coverage.html#demonstrations');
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
