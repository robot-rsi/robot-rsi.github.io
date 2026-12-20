import {runs} from './catalog.js?v=33';

// Tasks describe their data. Methods match that data independently of the example picker.
export const goals = {
  model: 'Train a model', policy: 'Improve policy', reward: 'Learn reward',
  harness: 'Improve harness', sim: 'Build a simulator', eval: 'Evaluate', code: 'Optimize code',
};
export const sources = {
  sim:'Simulators', agent:'Agent tasks', sft:'Demos', real:'Real world',
  tables:'Task tables', qa:'Reasoning', programs:'Programs', own:'My data',
};
const rl = ['env','harbor','qa'];
const method = (goal, name, kinds, description, art='loop') => ({goal,name,kinds,description,art});
export const methods = {
  grpo: method('model','GRPO',rl,'Compare rewards within a group of attempts.','groups'),
  rloo: method('model','RLOO',rl,'Compare each attempt with the others.','others'),
  cispo: method('model','CISPO',rl,'Clip importance weights for each update.','clip'),
  coevolve: method('model','GEPA + GRPO',['env'],'Improve instructions first, then train the model.'),
  sft: method('model','SkyRL SFT',['demos'],'Learn from example answers.','episodes'),
  titan: method('model','TorchTitan SFT',['demos'],'Train Muse Glimmer 1.5 on eight GPUs.','network'),
  enpire: method('policy','ENPIRE',['episodes'],'Learn a reward from labeled episodes, then improve act.py.','episodes'),
  camera: method('policy','ENPIRE · Vision',['episodes'],'Learn the reward from camera frames.','verify'),
  policy: method('policy','Code as policy',['regrasp'],'Improve act.py using the FR3 regrasp score.'),
  reward: method('reward','ENPIRE',['episodes'],'Fit reward.py to success and failure labels.','verify'),
  aspire: method('harness','ASPIRE',['skills'],'Grow a skill library and test it on held-out tasks.','store'),
  validation: method('harness','ASPIRE · Validation',['skills'],'Use training and validation tasks only.','verify'),
  gepa: method('harness','GEPA',['harbor'],'Rewrite instructions from past attempts.','groups'),
  meta: method('harness','Meta-Harness',['harbor'],'Revise instructions and tools using the full history.','network'),
  robust: method('harness','Agent as policy',['boxes'],'Improve the Codex harness for randomized scenes.'),
  build: method('sim','Real2Sim2Real',['scene'],'Fit a MuJoCo scene to FR3 video and depth.'),
  fit: method('sim','Camera fitting',['orbit'],'Fit the camera path to orbit frames.'),
  offline: method('sim','Video only',['kitchen'],'Reconstruct the kitchen from video.','episodes'),
  sidecar: method('sim','Video + interaction',['kitchen'],'Probe the target simulator during reconstruction.'),
  pear: method('eval','PEAR',['env','pear'],'Score a PEAR checkpoint on the selected episodes.','verify'),
  perturb: method('eval','PEAR · Perturbations',['env'],'Compare camera, light, objects and noise with the original.','groups'),
  neso: method('eval','Neso',['neso','harbor'],'Score the Neso agent with robot tools.','verify'),
  autoresearch: method('code','AutoResearch',['text'],'Search for a better training script on TinyStories.'),
  circle: method('code','AlphaEvolve',['circles'],'Evolve a program that maximizes the sum of radii.','groups'),
};

const task = (id,name,source,kind,art,base) => ({id,name,source,kind,art,base});
export function makeLibrary(envs) {
  return [
    ...envs.map(t=>({...t,source:'sim',kind:'env',base:'efe/suites'})),
    task('lift','Lift a block','sim','episodes','sim'),
    task('grasp','Regrasp a cube','real','regrasp','real','real_fr3_cube/policy_code_codex'),
    task('efe','EFE manipulation','agent','harbor','sim','efe/rl'),
    task('openrua','ROS 2 control','agent','harbor','control','openrua/rl'),
    task('nav','Indoor navigation','agent','harbor','agent','embodiedbench/rl'),
    task('gsm','GSM8K solutions','sft','demos','math','qa/gsm8k-sft'),
    ...[['arith','Arithmetic'],['arith-image','Read expressions'],['chain','Follow a chain'],['ledger','Balance a ledger'],['gsm8k','GSM8K']].map(
      ([id,name])=>task(id,name,'qa','qa',id==='arith-image'?'docs':'math','qa/'+id)),
    task('skills','Lift skill library','tables','skills','docs'),
    task('single','Place in one box','real','boxes','box','real_fr3_cube/policy_t1_robust_single_agent_codex'),
    task('multi','Choose a box','real','boxes','boxes','real_fr3_cube/policy_t1_robust_multi_agent_codex'),
    task('table','FR3 scene','real','scene','real','real2sim2real/run'),
    task('camera','FR3 orbit video','real','orbit','video','real_fr3_cube/camera_fit_codex'),
    task('kitchen','LIBERO kitchen','sim','kitchen','video'),
    task('libero','LIBERO','sim','pear','sim','efe/libero'),
    task('robodojo','RoboDojo','sim','pear','control','efe/robodojo'),
    task('spatial','LIBERO-Spatial','sim','neso','boxes','efe/libero_spatial'),
    task('script','Train on TinyStories','programs','text','docs','autoresearch/autoresearch'),
    task('circles','Pack 26 circles','programs','circles','packing','circle_pack/alphaevolve'),
    task('my-episodes','My MuJoCo task','own','episodes','sft'),
    task('my-harbor','My Harbor tasks','own','harbor','control','own_agent_rl/run'),
    task('my-tables','My simulator tasks','own','skills','docs'),
    task('demos','My demonstrations','own','demos','sft','qa/gsm8k-sft'),
  ];
}

const pearTasks = ['lmx/object-orange-juice-in-basket-illumination-switch','casa/pnp-counter-to-sink',
  'casa365/turn-on-microwave','molmo/pick-and-place-color','vlb/texas-holdem','arc/hedgehog_in_cage_02'];
export const examples = {
  skyrl: ['SkyRL','grpo',['mw/drawer-open-v3','casa/pnp-counter-to-sink']],
  enpire: ['ENPIRE','enpire',['lift']],
  aspire: ['ASPIRE','aspire',['skills']],
  pear: ['PEAR','pear',['libero']],
  neso: ['Neso','neso',['spatial']],
  real2sim2real: ['Real2Sim2Real','build',['table']],
  torchtitan: ['TorchTitan','titan',['gsm']],
  coevolve: ['GEPA + GRPO','coevolve',['mw/drawer-close-v3']],
  autoresearch: ['AutoResearch','autoresearch',['script']],
  circle_pack: ['Circle Pack','circle',['circles']],
};
export const isRL = key => ['grpo','rloo','cispo'].includes(key);
export const isEval = state => state.goal === 'eval';
export function compatible(goal,tasks) {
  if (!tasks.length) return [];
  return Object.keys(methods).filter(key => {
    const rule = methods[key];
    if (goal && rule.goal !== goal) return false;
    if (tasks.length > 1 && tasks.some(t=>t.kind !== 'env')) return false;
    return tasks.every(t=>{
      if (!rule.kinds.includes(t.kind)) return false;
      if (key === 'coevolve') return t.id.startsWith('mw/');
      if (key === 'neso') return t.kind === 'neso' || t.id === 'efe';
      if (key === 'pear' && t.kind === 'env') return pearTasks.includes(t.id);
      if (key === 'perturb') return t.id === pearTasks[0] && tasks.length === 1;
      return true;
    });
  });
}
export function pool(library,goal) {
  return library.filter(t=>compatible(goal,[t]).length);
}
export function selectTasks(current,task,addOnly=false) {
  if (task.kind !== 'env') return [task];
  const list = current.filter(t=>t.kind === 'env');
  if (list.includes(task)) return addOnly ? list : list.filter(t=>t!==task);
  return [...list,task];
}
const baseName = key=>runs[key].artifact.start.base;
export const checkpoints = {
  'PEAR · LIBERO':baseName('efe/libero'), 'PEAR · 27B':baseName('efe/robodojo'),
  'Neso-4B':baseName('efe/libero_spatial'), 'Muse Glimmer 1.5': 'assets/hf/Muse-Glimmer-1.5-30B',
};
export const checkpoint = model => checkpoints[model] || 'Qwen/'+model;
function modelsFor(task,key) {
  if (isRL(key)) return [...new Set([baseName(task.base).split('/').pop(),'Qwen3.5-4B','Qwen3.5-9B'])];
  if (key==='sft') return ['Qwen3-0.6B','Qwen3.5-4B'];
  if (key==='titan') return ['Muse Glimmer 1.5'];
  if (key==='coevolve') return ['Qwen3.5-9B'];
  if (key==='neso') return ['Neso-4B','Qwen3.5-4B'];
  if (key==='perturb' || task.id==='libero') return ['PEAR · LIBERO','PEAR · 27B'];
  if (key==='pear') return ['PEAR · 27B'];
  if (task.kind==='kitchen') return ['Codex','Claude Code'];
  if (task.kind==='text') return ['Claude Code'];
  if (task.kind==='circles') return ['Azure OpenAI'];
  if (['episodes','skills'].includes(task.kind)) return ['GPT-6 Luna'];
  return ['Codex'];
}
function runKeys(t,key,model) {
  if (t.kind==='episodes') return ['enpire/'+({camera:'enpire-cam'}[key] || key)];
  if (t.kind==='skills') return ['aspire/'+(key==='validation'?'loop':'aspire')];
  if (t.kind==='kitchen') return ['liberosim/sim_build_'+(key==='offline'?'s1':'s2')+'_'+(model==='Codex'?'codex':'opus')];
  if (key==='gepa' || key==='meta') return ['own_harness_rsi/run'];
  if (key==='coevolve') return ['efe/coevolve','efe/coevolve_model'];
  if (key==='neso' && t.kind==='harbor') return ['efe/neso'];
  if (key==='perturb') return ['efe/pear_perturb'];
  if (key==='pear' && t.kind==='env') return ['efe/pear_unseen'];
  return [t.base];
}
export function compose(goal,tasks,prev={}) {
  const choices = compatible(goal,tasks);
  const method = choices.includes(prev.method) ? prev.method : choices[0];
  if (!method) return {goal,tasks:[],choices,models:[],params:{},counts:[],runs:[]};
  const t = tasks[0];
  const models = modelsFor(t,method);
  const model = models.includes(prev.model) ? prev.model : models[0];
  const base = runKeys(t,method,model).map(id=>runs[id]);
  const sameInputs = t === prev.tasks?.[0];
  const keep = prev.method === method && (sameInputs || (t.kind==='env' && prev.tasks?.[0]?.kind==='env'));
  const counts = goal==='eval' ? [['Repeats per episode',1]] :
    base.map(r=>[base.length>1 ? r.loop.name==='program'?'Harness rounds':'Model rounds':
      goal==='policy' && t.kind==='episodes'?'Reward rounds':'Max rounds',r.loop.max_rounds]);
  if (goal==='policy' && t.kind==='episodes') {
    const policy=base[0].test_evaluator.rollout.loops.find(l=>l.name==='policy');
    counts.push(['Policy rounds',policy.round_control.stop_when.max_rounds]);
  }
  if (keep && prev.counts) counts.forEach((c,i)=>c[1]=prev.counts[i]?.[1] ?? c[1]);
  const params = sameInputs ? {...prev.params} : {};
  if (goal!=='policy' && t.kind==='episodes') for (const key of ['obs','separate','task_def','starts','target','sim']) delete params[key];
  if (goal!=='harness') delete params.harness;
  if (method!=='titan') delete params.weights;
  if (method==='validation') delete params.test_tasks;
  return {goal,tasks,method,model,choices,models,runs:base,counts,params};
}
export function example(library,key) {
  const [,method,ids]=examples[key];
  return compose(methods[method].goal,ids.map(id=>library.find(t=>t.id===id)),{method});
}
export function forGoal(library,goal,prev={}) {
  const tasks = compatible(goal,prev.tasks || []).length ? prev.tasks :
    goal==='model' ? example(library,'skyrl').tasks :
    goal==='eval' ? example(library,'pear').tasks :
    [pool(library,goal).find(t=>t.source===({harness:'tables',sim:'real'}[goal])) || pool(library,goal)[0]];
  return compose(goal,tasks,prev);
}
