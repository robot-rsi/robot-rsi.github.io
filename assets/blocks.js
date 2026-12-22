import {collections,fastPreset,collectionPreset,trainingPreset} from './presets.js?v=45';
import {compose,methods,compatible,isRL} from './recipes.js?v=42';

// Product choices and installed training recipes are distinct. Both the
// workbench and the diagram resolve selections through assemble().
const data=(name,task)=>({name,task});
export const datasets={
  'efe-raw':data('EFE-raw'),
  'efe-tool':data('EFE-tool'),
  fast:data('Fast-RUA'),
  spatial:data('LIBERO-Spatial'),
  universe:data('RoboUniverse-10K'),
  gsm:data('GSM8K','gsm'),
  gsm8k:data('GSM8K','gsm8k'),
  episodes:data('EFE · Simulators'),
  ...Object.fromEntries(Object.entries(collections).map(([id,[name]])=>[id,data(name)])),
  'my-harbor':data('Custom Harbor tasks','my-harbor'),
  skills:data('ASPIRE · Lift','skills'),
  'my-tables':data('ASPIRE · Custom tables','my-tables'),
  table:data('FR3 · Video + depth','table'),
  grasp:data('FR3 · Reconstructed scene','grasp'),
};
const shared=['episodes',...Object.keys(collections),'universe','my-harbor'];
const modelFields=['model','backend'];
export const tracks={
  sft:{name:'Model RSI · SFT',data:['efe-raw','efe-tool','fast','spatial','universe','gsm'],
    recipes:['raw','tool','fast'],fields:modelFields,start:'fast',action:'Learn from demonstrations'},
  rl:{name:'Model RSI · RL',data:[...shared,'spatial','gsm8k'],recipes:['grpo','rloo','cispo','ppo','opd','neso','dagger'],
    fields:modelFields,start:'episodes',action:'Train on rollout rewards'},
  harness:{name:'Harness RSI',data:[...shared,'skills','my-tables'],recipes:['harness-rsi','meta','r2si','gepa','aspire'],
    fields:['model','base','proposer'],start:'efe',action:'Improve agent instructions and tools'},
  artifact:{name:'Artifact RSI',data:['table','grasp'],recipes:['build','policy','dagger','enpire'],
    fields:['model','base'],start:'table',action:'Build a simulator or improve a policy'},
};

// Standalone examples retain their own run configs. Highlight their training
// families without converting an evaluation or a two-stage run into a preset.
const goalTracks={model:'rl',eval:'rl',harness:'harness',policy:'artifact',reward:'artifact',sim:'artifact',code:'artifact'};
export function activeTracks({blocks,goal,method}) {
  if (blocks) return [blocks.track];
  if (method==='coevolve') return ['rl','harness'];
  if (method==='sft' || method==='titan') return ['sft'];
  return [goalTracks[goal]];
}

const rule=(name,art,description)=>({name,art,description});
export const recipes={
  raw:rule('raw-SFT','episodes','Train on recorded answers or actions.'),
  tool:rule('tool-SFT','network','Learn when and how to call tools.'),
  fast:rule('Fast-RUA','groups','Mix verified robot demonstrations with visual questions and answers.'),
  ppo:rule('PPO','clip','Limit how far each policy update moves.'),
  grpo:methods.grpo, rloo:methods.rloo, cispo:methods.cispo,
  opd:rule('OPD','others','Distill a teacher’s feedback on the student’s own rollouts.'),
  neso:rule('NESO','verify','Train a tool-using agent with GRPO on LIBERO-Spatial.'),
  dagger:rule('DAgger','episodes','Collect expert corrections on states the policy visits.'),
  'harness-rsi':rule('Harness-RSI','loop','Start with the built-in harness loop, which uses GEPA.'),
  meta:rule('MetaHarness','network',methods.meta.description),
  r2si:rule('R²SI','others','Search for improvements to the agent harness.'),
  gepa:methods.gepa, aspire:methods.aspire,
  build:rule('real2sim2real','loop','Fit a MuJoCo simulator to the FR3 camera and depth recordings.'),
  policy:methods.policy, enpire:methods.enpire,
};
export const fields={model:'Model',backend:'Backend',base:'Base harness',proposer:'Proposer'};
export const labels={
  q4:'Qwen-4B',q9:'Qwen-9B',q27:'Qwen-27B',q35:'Qwen-35B',q06:'Qwen3-0.6B',
  inkling:'Inkling-Small',muse:'Muse Glimmer 1.5',skyrl:'SkyRL',titan:'TorchTitan',tinker:'SkyRL · Tinker API',stage4:'NESO · Stage 4',
  luna:'GPT-Luna',sol:'GPT-6.2 Sol',codex:'Codex',pi:'Robo-pi',astra:'GPT 6.3 Astra',
  terminus:'Terminus 2',gateway:'Gateway default',
};
export const checkpoints={q4:'Qwen3.5-4B',q9:'Qwen3.5-9B',q06:'Qwen3-0.6B',q27:'Qwen3.8-27B',muse:'Muse Glimmer 1.5'};
export const settings={
  model:['q4','q9','q27','q35','inkling','muse','q06'],
  backend:['skyrl','titan','tinker'],
  base:['codex','pi'],
  proposer:['luna','astra'],
};
export function options(b,key) {
  if (b.recipe==='neso') return key==='model'?['stage4']:['skyrl'];
  if (b.track==='artifact') return key==='model'?['sol']:['codex'];
  if (b.track!=='harness') return settings[key];
  const ids=key==='model'?['luna']:settings[key];
  if (key==='base' && b.recipe==='aspire') return ['terminus',...ids];
  return b.data==='my-harbor' && key!=='base'?['gateway',...ids]:ids;
}
// Only combinations checked against the source configs are selectable.
// The first match is the default. Cards outside this list stay visible.
const verified=[];
function allow(track,inputs,methods,settings) {
  for (const data of inputs) for (const recipe of methods) for (const fields of settings)
    verified.push({track,data,recipe,...fields});
}
const skyrl=(...models)=>models.map(model=>({model,backend:'skyrl'}));
const titan={model:'muse',backend:'titan'};
const harbor=Object.keys(collections);
const rl=['grpo','rloo','cispo'];
const harness=['gepa','harness-rsi','meta'];
const agent=(model,base='codex')=>({model,base,proposer:model});
allow('sft',['fast'],['fast'],skyrl('q27'));
const tinker={model:'q06',backend:'tinker'};
allow('sft',['gsm'],['raw'],[...skyrl('q4','q06'),titan,tinker]);
allow('rl',['episodes',...harbor],rl,skyrl('q4','q9','q27'));
allow('rl',['my-harbor'],rl,skyrl('q4','q9'));
allow('rl',harbor,['grpo'],[titan]);
allow('rl',['gsm8k'],rl,skyrl('q06','q4','q9'));
allow('rl',['gsm8k'],['grpo'],[tinker]);
allow('rl',['episodes'],['grpo'],[{model:'q9',backend:'tinker'}]);
allow('rl',['spatial'],['neso'],skyrl('stage4'));
allow('harness',harbor,harness,[agent('luna')]);
allow('harness',['my-harbor'],harness,[agent('gateway')]);
allow('harness',['skills','my-tables'],['aspire'],[agent('luna','terminus')]);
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
// Only give directions for an actual pairing, never a speculative setup.
export function pairingHint(b,key,value,tasks) {
  if (key==='data') return '';
  const choices=verified.filter(row=>row.track===b.track && row[key]===value);
  const row=choices.find(r=>r.data===b.data) || choices[0];
  if (!row) return '';
  const data=row.backend==='tinker' && row.data==='episodes'?'EFE · Meta-World':datasets[row.data].name;
  const names=[];
  if (row.data!==b.data || !supportsTasks(row,tasks)) names.push(data);
  if (row.recipe!==b.recipe && key!=='recipe') names.push(recipes[row.recipe].name);
  if (row.backend && row.backend!==b.backend && key!=='backend') names.push(labels[row.backend]);
  return names.length?'Available with '+names.join(' + '):'';
}
// Retain compatible choices when changing data. Model and backend options select a pair.
function chooseBlock(b,key,value) {
  const {track,data,recipe}=b;
  const exact=match({...b,[key]:value});
  if (exact) return exact;
  if (key==='data') return defaults(track,value,recipe) || defaults(track,value);
  if (key==='recipe' && track==='artifact') return match({track,recipe:value});
  if (key==='model' || key==='backend') return match({track,data,recipe,[key]:value});
  return null;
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
  const method=({'harness-rsi':'gepa',raw:b.backend==='titan'?'titan':'sft',fast:'sft'})[b.recipe]||b.recipe;
  const model=checkpoints[b.model]||labels[b.model];
  const common={blocks:b,tasks,goal,method,model};
  const empty={...common,counts:[],params,missing,runs:[],choices:[],models:[]};
  if (!tasks.length) return empty;
  const preset=trainingPreset(b) || (id==='fast'?fastPreset():Object.hasOwn(collections,id)?collectionPreset(id,track==='harness',b.backend==='titan'):null);
  if (preset) {
    const rounds=preset.rounds ?? (track==='harness'?5:collections[id]?.[1]);
    const retain=same && prev.preset?.revision===preset.revision;
    const counts=rounds?[['Max rounds',retain?prev.counts[0]?.[1]??rounds:rounds]]:[];
    if (b.backend!=='titan' && b.recipe!=='neso') delete params.weights;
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
  else if (method==='sft' || method==='titan') b=defaults('sft',t.id);
  else if (method==='aspire') b=defaults('harness',t.id);
  else if (method==='build' || method==='policy') b=defaults('artifact',t.id);
  else if (t.id==='my-harbor') b=defaults(state.goal==='harness'?'harness':'rl',t.id,method);
  if (!b || !tracks[b.track].recipes.includes(b.recipe)) return state;
  if (b.backend) b.model=Object.keys(checkpoints).find(key=>checkpoints[key]===model);
  if (method==='titan') b.backend='titan';
  const next=assemble(library,{...b,tasks:state.tasks.map(item=>item.id)});
  if (!next || next.method!==method || next.model!==model) return state;
  return {...next,counts:state.counts,params:state.params,missing:state.missing};
}
