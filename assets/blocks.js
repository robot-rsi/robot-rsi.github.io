import {collections,harnessRuntime,collectionPreset,trainingPreset} from './presets.js?v=55';
import {compose,methods,compatible,isRL} from './recipes.js?v=55';

// Product choices and installed training recipes are distinct. Both the
// workbench and the diagram resolve selections through assemble().
const data=(name,task)=>({name,task});
export const datasets={
  neso:data('NESO-18K'),
  libero:data('LIBERO'),
  robocasa:data('RoboCasa'),
  robodojo:data('RoboDojo'),
  robotwin:data('RoboTwin'),
  spatial:data('LIBERO-Spatial'),
  universe:data('RoboUniverse-10K'),
  episodes:data('EFE · Simulators'),
  ...Object.fromEntries(Object.entries(collections).map(([id,[name]])=>[id,data(name)])),
  skills:data('Lift task tables','skills'),
  table:data('FR3 · Video + depth','table'),
  grasp:data('FR3 · Reconstructed scene','grasp'),
};
const shared=['episodes',...Object.keys(collections),'universe'];
const modelFields=['model','backend'];
const demos=['neso','libero','robocasa','robodojo','robotwin'];
export const tracks={
  sft:{name:'Model RSI · SFT',data:demos,
    recipes:['full','lora','fast'],fields:modelFields,start:'neso',action:'Learn from demonstrations'},
  rl:{name:'Model RSI · RL',data:[...shared,'spatial'],recipes:['grpo','rloo','cispo','ppo','opd','dagger'],
    fields:modelFields,start:'episodes',action:'Train on rollout rewards'},
  harness:{name:'Harness RSI',data:[...shared,'skills'],recipes:['gepa','meta','aspire'],
    fields:['model','base','proposer'],start:'efe',action:'Improve agent instructions and tools'},
  artifact:{name:'Artifact RSI',data:['table','grasp'],recipes:['build','policy','dagger'],
    fields:['model','base'],start:'table',action:'Build a simulator or improve a policy'},
};

// Standalone examples retain their own run configs. Highlight their training
// families without converting an evaluation or a two-stage run into a preset.
const goalTracks={model:'rl',eval:'rl',harness:'harness',policy:'artifact',reward:'artifact',sim:'artifact',code:'artifact'};
export function activeTracks({blocks,goal,method}) {
  if (blocks) return [blocks.track];
  if (method==='coevolve') return ['rl','harness'];
  return [goalTracks[goal]];
}

const rule=(name,art,description)=>({name,art,description});
export const recipes={
  raw:rule('raw-SFT','episodes','Train on recorded answers or actions.'),
  tool:rule('tool-SFT','network','Learn when and how to call tools.'),
  full:rule('Full SFT','episodes','Update all model weights on demonstration trajectories.'),
  lora:rule('LoRA SFT','groups','Train a low-rank adapter on demonstrations.'),
  fast:rule('SFT + VQA','groups','Mix verified robot demonstrations with visual questions and answers.'),
  ppo:rule('PPO','clip','Limit how far each policy update moves.'),
  grpo:methods.grpo, rloo:methods.rloo, cispo:methods.cispo,
  opd:rule('OPD','others','Distill a teacher’s feedback on the student’s own rollouts.'),
  dagger:rule('DAgger','episodes','Collect expert corrections on states the policy visits.'),
  meta:rule('MetaHarness','network',methods.meta.description),
  gepa:methods.gepa, aspire:{...methods.aspire,name:'ASPIRE'},
  build:methods.build,
  policy:methods.policy,
};
export const fields={model:'Model',backend:'Backend',base:'Base harness',proposer:'Proposer'};
export const labels={
  q4:'Qwen3.5-4B',q9:'Qwen3.5-9B',q27:'Qwen3.8-27B',
  inkling:'Inkling-Small',muse:'Muse Glimmer 1.5',skyrl:'SkyRL',titan:'TorchTitan',tinker:'SkyRL · Tinker API',stage4:'Neso-4B',
  luna:'GPT-Luna',sol:'GPT-6.2 Sol',codex:'Codex',claude:'Claude Code',chat:'Chat',astra:'GPT 6.3 Astra',
  terminus:'Terminus 2',gateway:'Gateway default',
};
const checkpoints={q4:labels.q4,q9:labels.q9,q27:labels.q27,muse:labels.muse};
export function modelName(b,id=b.model) {
  if (id==='q27' && b.track==='sft') return 'Qwen3.5-27B';
  return labels[id];
}
export const settings={
  model:['q4','q9','q27','inkling','muse'],
  backend:['skyrl','titan','tinker'],
  base:Object.keys(harnessRuntime),
  proposer:['luna','astra'],
};
export function options(b,key) {
  if (b.track==='sft' && key==='model' && b.recipe==='full') return ['q4','q27'];
  if (b.model==='stage4') return key==='model'?['stage4']:['skyrl'];
  if (b.track==='artifact') return key==='model'?['sol']:['codex'];
  if (b.track!=='harness') return settings[key];
  const ids=key==='model'?['luna']:settings[key];
  if (key==='base' && b.recipe==='aspire') return ['terminus'];
  return ids;
}
// Only combinations checked against the source configs are selectable.
// The first compatible row supplies the defaults.
const verified=[];
function allow(track,inputs,methods,settings) {
  for (const data of inputs) for (const recipe of methods) for (const fields of settings)
    verified.push({track,data,recipe,...fields});
}
const skyrl=(...models)=>models.map(model=>({model,backend:'skyrl'}));
const titan={model:'muse',backend:'titan'};
const harbor=Object.keys(collections);
const rl=['grpo','rloo','cispo'];
const harness=['gepa','meta'];
const agent=(model,base='codex')=>({model,base,proposer:model});
allow('sft',demos,['full','fast'],['skyrl','titan'].flatMap(backend=>['q4','q27'].map(model=>({model,backend}))));
allow('sft',demos,['lora'],skyrl('q4'));
allow('rl',['episodes',...harbor],rl,skyrl('q4','q9','q27'));
allow('rl',harbor,['grpo'],[titan]);
allow('rl',['episodes'],['grpo'],[{model:'q9',backend:'tinker'}]);
allow('rl',['spatial'],['grpo'],skyrl('stage4'));
allow('harness',harbor,harness,settings.base.map(base=>agent('luna',base)));
allow('harness',['skills'],['aspire'],[agent('luna','terminus')]);
const fr3={model:'sol',base:'codex'};
allow('artifact',['table'],['build'],[fr3]);
allow('artifact',['grasp'],['policy'],[fr3]);

function match(input) {
  const row=verified.find(b=>Object.keys(b).every(k=>input[k]===undefined || input[k]===b[k]));
  return row?{...row}:null;
}
export function defaults(track,data=tracks[track].start,recipe) {
  return match({track,data,recipe});
}

// The older EFE trainer uses an image specific to Meta-World.
function supportsTasks(b,tasks) {
  return b.backend!=='tinker' || b.data!=='episodes' || tasks.every(t=>t.id.startsWith('mw/'));
}
export function selectBlock(b,key,value,tasks=[]) {
  const next=chooseBlock(b,key,value);
  return next && supportsTasks(next,tasks)?next:null;
}
// A method determines the admissible data. With a different method or
// dataset, preserve compatible settings and reset only incompatible fields.
export function choicesFor(b,key) {
  const track=tracks[b.track];
  if (key==='recipe') return track.recipes.filter(recipe=>match({track:b.track,recipe}));
  if (key==='data') return track.data.filter(data=>match({track:b.track,recipe:b.recipe,data}));
  return options(b,key).filter(value=>match({track:b.track,data:b.data,recipe:b.recipe,[key]:value}));
}
function chooseBlock(b,key,value) {
  const {track,data,recipe}=b;
  const exact=match({...b,[key]:value});
  if (exact) return exact;
  if (key==='recipe') return defaults(track,data,value) || match({track,recipe:value});
  if (key==='data') return defaults(track,value,recipe);
  return match({track,data,recipe,[key]:value});
}

export function assemble(library,input,prev={}) {
  const track=input.track;
  if (!Object.hasOwn(tracks,track)) return null;
  const id=input.data??match(input)?.data??tracks[track].start;
  let b=match({...input,data:id});
  if (!b) return null;
  const info=datasets[id];
  const old=prev.blocks;
  const same=old?.track===track && old.data===id;
  const sharedPaths=old?.data===id && (Object.hasOwn(collections,id) || id==='my-harbor');
  const params=same?{...prev.params}:{};
  if (sharedPaths) for (const key of ['root','splits']) {
    if (prev.params[key]) params[key]=prev.params[key];
  }
  const missing=!!((same || sharedPaths) && prev.missing);
  let tasks;
  if (id==='episodes') {
    const ids=input.tasks??(old?.data===id?prev.tasks.map(t=>t.id):['mw/drawer-open-v3']);
    tasks=[...new Set(ids.map(k=>library.find(t=>t.id===k && t.kind==='env')).filter(Boolean))];
  } else if (info.task) tasks=[library.find(t=>t.id===info.task)];
  else tasks=[{id,name:info.name,source:'data',kind:Object.hasOwn(collections,id)?'harbor':'dataset'}];
  // A task added from the catalog may need the multi-suite SkyRL runner.
  if (!supportsTasks(b,tasks)) b=match({...b,backend:'skyrl'});
  const goal=track==='artifact'?b.recipe==='policy'?'policy':'sim':track==='harness'?'harness':'model';
  const method=track==='sft'?'sft':b.recipe;
  const model=modelName(b);
  const common={blocks:b,tasks,goal,method,model};
  const empty={...common,counts:[],params,missing,runs:[],choices:[],models:[]};
  if (!tasks.length) return empty;
  const preset=trainingPreset(b) || (Object.hasOwn(collections,id)?collectionPreset(id,track==='harness',b.backend==='titan'):null);
  if (preset) {
    const rounds=preset.rounds ?? (track==='harness'?5:collections[id]?.[1]);
    const retain=same && prev.preset?.revision===preset.revision;
    const counts=rounds?[['Max rounds',retain?prev.counts[0]?.[1]??rounds:rounds]]:[];
    for (const name of Object.keys(params)) if (!preset.fields.some(([key])=>key===name)) delete params[name];
    return {...empty,preset,counts,runs:[preset]};
  }
  if (!compatible(goal,tasks).includes(method)) throw Error('Unbound recipe '+id+'/'+method);
  const state=compose(goal,tasks,{...(same?prev:{}),method,model});
  // An explicit model choice is never silently replaced by a preset default.
  if (goal==='model' && state.model!==model) {
    if (track==='rl' && b.model==='q27') state.model=model;
    else throw Error('Unbound checkpoint '+id+'/'+model);
  }
  if (sharedPaths) Object.assign(state.params,params);
  return {...state,blocks:b,missing};
}

export function revise(library,state,key,value) {
  const b=state.blocks;
  if (key==='track') {
    const next=(b && defaults(value,b.data)) || defaults(value);
    return assemble(library,next,state);
  }
  const next=key==='tasks'?{...b,tasks:value}:selectBlock(b,key,value,state.tasks);
  return next && assemble(library,next,state);
}

// Old deep links still open the exact source recipe when it has no equivalent
// in the four tracks (e.g. evaluation, reward fitting, program search).
export function fromSource(library,state) {
  const t=state.tasks[0];
  const {method,model}=state;
  let b;
  if (isRL(method) && t.kind==='env') b=defaults('rl','episodes',method);
  else if (method==='aspire') b=defaults('harness',t.id);
  else if (method==='build' || method==='policy') b=defaults('artifact',t.id);
  if (!b || !tracks[b.track].recipes.includes(b.recipe)) return state;
  if (b.backend) b.model=Object.keys(checkpoints).find(key=>checkpoints[key]===model);
  const next=assemble(library,{...b,tasks:state.tasks.map(item=>item.id)});
  if (!next || next.method!==method || next.model!==model) return state;
  return {...next,counts:state.counts,params:state.params,missing:state.missing};
}
