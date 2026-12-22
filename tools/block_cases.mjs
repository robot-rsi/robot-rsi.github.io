// Run with Node. Emit representative configs for validation against each
// matching checkout. Never start training jobs here.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeLibrary,examples} from '../assets/recipes.js?v=42';
import {tracks,activeTracks,assemble,defaults,revise,options,selectBlock} from '../assets/blocks.js?v=46';
import {dataLogo,logo} from '../assets/logos.js?v=45';
import {collections} from '../assets/presets.js?v=45';
import {recipeQuery,readBuild} from '../assets/state.js?v=46';
import {compile,controls} from '../assets/compiler.js?v=45';
import {plan} from '../assets/run.js?v=45';
import {revision} from '../assets/catalog.js?v=33';

const library=makeLibrary(JSON.parse(readFileSync(new URL('../data/environments.json',import.meta.url))));
globalThis.document={querySelector:()=>({textContent:'git clone git@github.com:williamzhangNU/robo_rsi.git\ncd robo_rsi'})};
globalThis.matchMedia=()=>({matches:true});
const {methodMark}=await import('../assets/components.js?v=46');
const saved=new Map();
globalThis.sessionStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
const files=new Map();
const exampleTracks={
  skyrl:['rl'],enpire:['artifact'],aspire:['harness'],pear:['rl'],neso:['rl'],
  real2sim2real:['artifact'],torchtitan:['sft'],coevolve:['rl','harness'],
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
    if (!files.has(yaml)) files.set(yaml,{name:name.split('&local=')[0],rev,yaml,command:result.command});
  }
}
const build=(track,data)=>assemble(library,{track,data});
for (const [track,spec] of Object.entries(tracks)) {
  assert.ok(compile(build(track)),track);
  for (const id of spec.recipes) {
    const mark=methodMark(id);
    if (logo(id)) assert.equal(mark,logo(id),id);
    else assert.match(mark,/^<svg class="drawing"[^>]*><(?:path|g|rect)\b/,id);
  }
  for (const data of spec.data) {
    const mark=dataLogo(data).match(/src="(assets\/logos\/[^"]+)"/);
    assert.ok(mark && readFileSync(new URL('../'+mark[1],import.meta.url)).length,data);
    const original=build(track,data);
    const picked=selectBlock(build(track).blocks,'data',data);
    assert.equal(picked?.data,original?.blocks.data);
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
  sft:['raw','tool'],rl:['ppo','opd','neso','dagger'],harness:['r2si','aspire'],artifact:['dagger','enpire'],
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
  ['sft&backend=tinker','gsm'],['rl&recipe=neso','spatial'],['sft&recipe=raw','gsm'],['harness&recipe=aspire','skills'],
]) {
  location.search='?track='+params;
  assert.equal(readBuild(library).blocks.data,data);
}
for (const [track,key,values] of [
  ['sft','data',['efe-raw','efe-tool','spatial','universe']],
  ['sft','model',['q4','q9','q35','inkling','muse','q06']],
  ['sft','backend',['titan','tinker']],
  ['rl','data',['universe']],['rl','model',['q35','inkling','q06','muse']],
  ['rl','backend',['titan']],['harness','data',['episodes','universe']],
  ['harness','proposer',['astra']],['harness','base',['pi']],
]) for (const value of values) assert.equal(revise(library,build(track),key,value),null,track+'/'+value);
for (const [track,data,model] of [['sft','gsm','q06'],['rl','gsm8k','q06'],['rl','episodes','q9']]) {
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
assert.equal(neso.blocks.recipe,'neso');
assert.equal(neso.goal,'model');
assert.equal(plan(neso).serve,undefined);
assert.match(compile(neso).files[0].yaml,/stage5_rl_run4/);
check({...neso,params:{weights:'runs/local-stage4'}});
const wild=build('rl','robowild');
assert.equal(revise(library,wild,'backend','tinker'),null);
assert.equal(revise(library,revise(library,wild,'recipe','rloo'),'backend','titan'),null);
assert.equal(revise(library,revise(library,wild,'backend','titan'),'recipe','cispo'),null);
assert.equal(revise(library,revise(library,wild,'backend','titan'),'data','episodes').blocks.backend,'skyrl');
assert.equal(revise(library,build('harness'),'data','skills').blocks.recipe,'aspire');
assert.equal(revise(library,build('harness','skills'),'recipe','gepa'),null);
location.search='?track=sft&data=efe-raw&recipe=raw&local=missing';
assert.ok(compile(readBuild(library)));
location.search='?track=rl&data=robowild&recipe=opd&rounds=4';
const restored=readBuild(library);
assert.deepEqual(restored.blocks,wild.blocks);
assert.equal(restored.counts[0][1],4);
for (const id of ['episodes','efe-raw','efe-tool']) assert.equal(dataLogo(id),dataLogo('efe'));
assert.equal(dataLogo('fast'),logo('fast'));
const sft=build('sft','gsm');
assert.ok(!tracks.sft.data.includes('demos'));
assert.ok(!library.some(t=>t.id==='demos'));
for (const url of ['?track=sft&data=demos','?tasks=demos&method=sft']) {
  location.search=url;
  const old=readBuild(library);
  assert.equal(old.blocks.data,'gsm');
  assert.ok(plan(old).commands.some(cmd=>cmd.includes('--demos 1024')));
}
const external={...sft,params:{demos:'runs/custom_examples'}};
const savedQuery=recipeQuery(external);
location.search='?'+savedQuery.replace('data=gsm','data=demos');
assert.deepEqual(compile(readBuild(library)),compile(external));
assert.ok(!plan(external).commands.some(cmd=>cmd.includes('--demos ')));
assert.ok(plan(external).notes.some(note=>note.includes('GSM8K')));
assert.doesNotMatch(savedQuery,/custom_examples/);
const titan=revise(library,sft,'backend','titan');
assert.equal(titan.blocks.model,'muse');
assert.equal(titan.method,'titan');
assert.ok(compile(titan).files[0].yaml.includes('torchtitan_sft.yaml'));
assert.equal(revise(library,titan,'backend','skyrl').method,'sft');
for (const s of [build('sft'),build('rl','robowild'),build('harness','ale'),titan]) {
  s.params=Object.fromEntries(controls(s).map(f=>[f.key,'runs/custom inputs/'+f.key]));
  check(s);
  assert.doesNotMatch(location.search,/custom/);
  const local=recipeQuery(s);
  saved.clear();
  location.search='?'+local;
  assert.equal(compile(readBuild(library)),null);
}
assert.equal(compile(assemble(library,{track:'rl',data:'episodes',tasks:[]})),null);
process.stdout.write(JSON.stringify([...files.values()]));
