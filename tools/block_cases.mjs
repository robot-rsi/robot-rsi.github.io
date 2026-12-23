// Run with Node. Emit representative configs for validation against each
// matching checkout. Never start training jobs here.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {recipeExamples,featured,projects,projectFor} from '../assets/examples.js?v=55';
import {makeLibrary,examples} from '../assets/recipes.js?v=55';
import {tracks,activeTracks,assemble,defaults,revise,options,choicesFor,selectBlock} from '../assets/blocks.js?v=55';
import {dataLogo,logo} from '../assets/logos.js?v=55';
import {collections} from '../assets/presets.js?v=55';
import {recipeQuery,readBuild} from '../assets/state.js?v=55';
import {compile,controls} from '../assets/compiler.js?v=55';
import {plan,quickSetup} from '../assets/run.js?v=55';
import {revision} from '../assets/catalog.js?v=55';

const library=makeLibrary(JSON.parse(readFileSync(new URL('../data/environments.json',import.meta.url))));
globalThis.document={querySelector:()=>({textContent:'git clone git@github.com:williamzhangNU/robo_rsi.git\ncd robo_rsi'})};
globalThis.matchMedia=()=>({matches:true});
const {methodMark}=await import('../assets/components.js?v=55');
const saved=new Map();
globalThis.sessionStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
const files=new Map();
const exampleTracks={
  skyrl:['rl'],enpire:['artifact'],aspire:['harness'],pear:['rl'],neso:['rl'],
  real2sim2real:['artifact'],coevolve:['rl','harness'],
  autoresearch:['artifact'],circle_pack:['artifact'],
};
for (const key of Object.keys(examples)) {
  globalThis.location={search:'?framework='+key};
  const state=readBuild(library);
  assert.deepEqual(activeTracks(state),exampleTracks[key],key);
  if (key==='neso') assert.equal(state.goal,'eval');
  if (key==='coevolve') assert.equal(compile(state).files.length,2);
  location.search='?'+recipeQuery(state);
  const restored=readBuild(library);
  assert.deepEqual(activeTracks(restored),exampleTracks[key],key);
  assert.deepEqual(compile(restored),compile(state),key);
}
const picker=recipeExamples(library);
for (const [track,items] of Object.entries(featured)) {
  assert.equal(new Set(items.map(([id])=>id)).size,4);
  for (const [id] of items) assert.ok(picker.find(p=>p.id===id).tracks.includes(track),id);
}
for (const id of ['neso','enpire']) {
  assert.ok(picker.some(row=>row.project===id));
  for (const spec of Object.values(tracks)) assert.ok(!spec.recipes.includes(id));
}
for (const {state,project} of picker) {
  if (project) assert.ok(projects[project]);
  globalThis.location={search:'?'+recipeQuery(state)};
  assert.equal(projectFor(readBuild(library)),project);
}
assert.equal(new Set(picker.map(item=>item.id)).size,picker.length);
for (const {id,state,tracks:families} of picker) {
  globalThis.location={search:'?'+recipeQuery(state)};
  const restored=readBuild(library);
  assert.deepEqual(activeTracks(restored),families,id);
  const result=compile(state);
  assert.ok(result,id);
  assert.deepEqual(compile(restored),result,id);
  const setup=quickSetup(restored);
  assert.ok(setup.includes(state.preset?.revision||revision),id);
  assert.match(setup,/^git clone /);
  assert.match(setup,/uv venv .* && source .venv\/bin\/activate/);
  assert.match(setup,/uv pip install /);
}
function check(state) {
  const name=recipeQuery(state);
  globalThis.location={search:'?'+name};
  const again=readBuild(library);
  assert.deepEqual(again.blocks,state.blocks,name);
  assert.deepEqual(activeTracks(again),[state.blocks.track],name);
  const result=compile(state);
  assert.deepEqual(compile(again),result,name);
  assert.ok(result,name);
  const setup=plan(state);
  const rev=state.preset?.revision||revision;
  assert.ok(setup.clone.endsWith(rev),name);
  assert.match(result.check,/--explain$/);
  assert.ok(result.run.includes((state.preset?.cli||'ruainfra')+' run --config recipe.yaml'));
  for (const {yaml} of result.files) {
    assert.doesNotMatch(yaml,/^ *(?:file|use|extends):|runs\/my-/m);
    if (!files.has(yaml)) files.set(yaml,{name:name.split('&local=')[0],rev,yaml,command:result.command});
  }
}
const build=(track,data)=>assemble(library,{track,data});
for (const [track,spec] of Object.entries(tracks)) {
  assert.ok(compile(build(track)),track);
  for (const id of spec.recipes) {
    const mark=methodMark(id);
    if (logo(id) && !Object.hasOwn(projects,id)) assert.equal(mark,logo(id),id);
    else assert.match(mark,/^<svg class="drawing"[^>]*><(?:path|g|rect)\b/,id);
  }
  for (const data of spec.data) {
    const mark=dataLogo(data).match(/src="(assets\/logos\/[^"]+)"/);
    if (['custom-sft','hf-chats','sharerua'].includes(data)) assert.match(dataLogo(data),/#stack/);
    else assert.ok(mark && readFileSync(new URL('../'+mark[1],import.meta.url)).length,data);
    const original=build(track,data);
    const picked=selectBlock(build(track).blocks,'data',data);
    assert.equal(picked?.data,choicesFor(build(track).blocks,'data').includes(data)?data:undefined);
    if (!original) continue;
    check(original);
    for (const recipe of spec.recipes) {
      const s=assemble(library,{track,data,recipe});
      if (!s) continue;
      check(s);
      for (const key of spec.fields) {
        for (const value of options(s.blocks,key)) {
          const next=revise(library,s,key,value);
          if (!next) continue;
          assert.equal(next.blocks[key],value);
          assert.equal(next.blocks.recipe,recipe);
          assert.equal(next.blocks.data,data);
          check(next);
        }
      }
    }
  }
}
for (const id of Object.keys(collections)) {
  const rl=build('rl',id);
  const harness=revise(library,rl,'track','harness');
  const titan=revise(library,rl,'backend','titan');
  assert.match(compile(titan).files[0].yaml,/muse_glimmer1_5_30b_mm_rl/);
  assert.equal(plan(titan).serve,undefined);
  assert.equal(harness.blocks.data,id);
  assert.equal(revise(library,harness,'track','rl').blocks.data,id);
  for (const s of [rl,harness,revise(library,harness,'recipe','meta')]) {
    assert.ok(compile(s).files[0].yaml.includes('benchmarks/'+id+'/'));
    assert.equal(controls(s).some(f=>f.key==='harness'),s.goal==='harness');
    assert.equal(compile(s).run.includes('serve-all'),id==='embodiverse');
  }
}
for (const [track,blocked] of Object.entries({
  sft:['raw','tool'],rl:['ppo','opd','neso','dagger'],harness:['r2si'],artifact:['dagger','enpire'],
})) {
  for (const recipe of blocked) {
    assert.equal(revise(library,build(track),'recipe',recipe),null,track+'/'+recipe);
    location.search='?track='+track+'&data='+tracks[track].start+'&recipe='+recipe;
    const restored=readBuild(library);
    assert.equal(restored.blocks.recipe,defaults(track).recipe);
    assert.ok(compile(restored));
  }
}
for (const [params,data] of [
  ['rl&backend=tinker','episodes'],['rl&recipe=neso','spatial'],['harness&recipe=aspire','skills'],
]) {
  location.search='?track='+params;
  assert.equal(readBuild(library).blocks.data,data);
}
for (const [track,key,values] of [
  ['sft','data',['spatial','universe']],
  ['sft','model',['q9','q35','inkling','muse','q06']],
  ['sft','backend',['tinker']],
  ['rl','data',['universe']],['rl','model',['q35','inkling','q06','muse']],
  ['rl','backend',['titan']],['harness','data',['episodes','universe']],
  ['harness','proposer',['astra']],['harness','base',['pi']],
]) for (const value of values) assert.equal(revise(library,build(track),key,value),null,track+'/'+value);
for (const [track,data,model] of [['rl','episodes','q9']]) {
  const api=revise(library,build(track,data),'backend','tinker');
  assert.equal(api.blocks.model,model);
  assert.match(plan(api).serve,/skyrl_box\/start.sh/);
  assert.match(compile(api).run,/^python -m roborsi run/);
  assert.equal(revise(library,api,'backend','skyrl').blocks.backend,'skyrl');
  check(api);
}
const mixed=assemble(library,{track:'rl',tasks:['mw/drawer-open-v3','casa/pnp-counter-to-sink']});
assert.equal(revise(library,mixed,'backend','tinker'),null);
const neso=build('rl','spatial');
assert.equal(neso.blocks.recipe,'grpo');
assert.equal(neso.method,'grpo');
assert.equal(projectFor(neso),'neso');
location.search='?track=rl&data=spatial&recipe=neso&model=stage4&backend=skyrl&rounds=1';
assert.deepEqual(compile(readBuild(library)),compile(neso));
assert.ok(!recipeQuery(neso).includes('recipe=neso'));
assert.equal(neso.goal,'model');
assert.equal(plan(neso).serve,undefined);
assert.match(compile(neso).files[0].yaml,/molinx-ai\/Neso-4B/);
check(neso);
const wild=build('rl','robowild');
assert.equal(revise(library,wild,'backend','tinker'),null);
assert.equal(revise(library,revise(library,wild,'recipe','rloo'),'backend','titan'),null);
assert.equal(revise(library,revise(library,wild,'backend','titan'),'recipe','cispo').blocks.backend,'skyrl');
assert.equal(revise(library,revise(library,wild,'backend','titan'),'data','episodes').blocks.backend,'skyrl');
assert.equal(revise(library,build('harness'),'recipe','aspire').blocks.data,'skills');
assert.equal(revise(library,build('harness','skills'),'recipe','gepa').blocks.data,'efe');
for (const [base,worker] of Object.entries({codex:'codex',claude:'claude-code',terminus:'terminus-2',chat:'chat'})) {
  const state=revise(library,build('harness'),'base',base);
  assert.ok(compile(state).files[0].yaml.includes('class_name: "'+worker+'"'));
}
for (const recipe of ['full','lora','fast']) {
  for (const data of tracks.sft.data) {
    const s=assemble(library,{track:'sft',recipe,data});
    const result=compile(s);
    const yaml=result.files[0].yaml;
    assert.ok(yaml.includes('runs/roborsi-data/'+data));
    assert.equal(yaml.includes('vqa_demos_path'),recipe==='fast');
    assert.ok(result.command.includes('prepare("'+data+'"'));
    assert.ok(yaml.includes('lora_rank: '+(recipe==='lora'?32:0)));
  }
}
for (const data of ['custom-sft','sharerua','hf-chats','efe-raw','efe-tool']) assert.equal(build('sft',data),null);
location.search='?track=rl&data=robowild&recipe=opd&rounds=4';
const restored=readBuild(library);
assert.deepEqual(restored.blocks,wild.blocks);
assert.equal(restored.counts[0][1],4);
for (const id of ['episodes','efe-raw','efe-tool']) assert.equal(dataLogo(id),dataLogo('efe'));
assert.equal(dataLogo('fast'),logo('fast'));
for (const url of ['?track=sft&data=demos','?tasks=demos&method=sft','?framework=torchtitan','?track=rl&data=retired']) {
  location.search=url;
  assert.equal(compile(readBuild(library)),null);
}
const titan=revise(library,wild,'backend','titan');
assert.equal(titan.blocks.model,'muse');
assert.equal(titan.method,'grpo');
assert.equal(revise(library,titan,'backend','skyrl').method,'grpo');
assert.equal(compile(assemble(library,{track:'rl',data:'episodes',tasks:[]})),null);
process.stdout.write(JSON.stringify([...files.values()]));
