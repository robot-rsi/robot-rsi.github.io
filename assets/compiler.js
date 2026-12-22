import {presetConfig} from './presets.js?v=45';
import {runs} from './catalog.js?v=33';
import {checkpoint, isRL, isEval} from './recipes.js?v=42';

const clone = data=>JSON.parse(JSON.stringify(data));
const inputNames = {episodes:'Episode folder', labels:'Label folder', sim:'Practice simulator',
  target:'Evaluation target', dev:'Development simulator', tasks:'Training and validation table',
  test_tasks:'Test table', splits:'Split folder', demos:'Demonstrations'};
const custom = {episodes:'runs/my-task/episodes',labels:'runs/my-task/labels',sim:'runs/my-task/sim',
  target:'runs/my-task/target',tasks:'runs/my-task/tasks',test_tasks:'runs/my-task/test'};
const signals = /^[a-zA-Z_][a-zA-Z0-9_]*(?:\s*,\s*[a-zA-Z_][a-zA-Z0-9_]*)*$/;
const folder = /^(?!-)[a-zA-Z0-9_./ -]+$/;

// The same fields supply the form, defaults, validation and YAML bindings.
export function controls(state) {
  if (!state?.tasks.length) return [];
  const task=state.tasks[0], base=state.runs[0], fields=[];
  const add = (key,label,initial) => {
    const value = state.params[key] ?? initial;
    const valid = typeof value==='string' && value.length <= 320 && value.trim() &&
      (key==='obs' ? signals : folder).test(value.trim()) && !/[\r\n]/.test(value);
    fields.push({key,label,initial,value,valid:!!valid});
  };
  if (state.preset) {
    for (const field of state.preset.fields) add(...field);
    return fields;
  }
  if (['episodes','skills','regrasp','boxes','harbor','demos'].includes(task.kind)) {
    if (task.kind==='harbor') {
      const src = task.id==='my-harbor' ? base : runs[task.base];
      add('root','Harbor tasks',src.file.replace(/[^/]+$/, 'tasks'));
      add('splits','Split folder',src.inputs.splits.path);
      if (state.goal==='harness') add('harness','Starting harness',base.artifact.start.harness);
    } else {
      for (const [key,entry] of Object.entries(base.inputs)) {
        if (!entry.path || (task.kind==='demos' && key!=='demos')) continue;
        add(key,inputNames[key],task.source==='own' ? custom[key] : entry.path);
      }
      if (task.kind==='episodes' && base.inputs.target) {
        add('obs','Policy observations',base.inputs.target.private.obs.join(', '));
        if (state.params.separate) {
          add('task_def','Folder with task.yaml','runs/my-task/definition');
          add('starts','Starting states','runs/my-task/starts');
        }
      }
    }
  }
  if (state.method==='titan') add('weights','Local weights',checkpoint(state.model));
  return fields;
}

function simulation(doc,state) {
  const groups = new Map();
  for (const task of state.tasks) {
    const suite=task.id.split('/')[0];
    if (!groups.has(suite)) groups.set(suite,[]);
    groups.get(suite).push(task.id);
  }
  const evaluation=isEval(state);
  const original=doc.evaluator;
  doc.inputs={};
  doc.evaluator={};
  for (const [key,envs] of groups) {
    const extra=runs['efe/pear_unseen'].evaluator[key];
    // The VLA suites share EfeChat. MolmoSpaces and VLABench take their
    // image and concurrency settings from the corresponding EFE suite.
    const ev=original[key] || {...original.mw, env_input:key,read_inputs:[key],
      image:extra.image,parallel_trials:extra.parallel_trials};
    doc.inputs[key]={artifact_type:'efe:EfeTarget',private:{},envs,
      ...evaluation ? {val:key==='casa'?7:8} : {train:2,val:1,test:1}};
    doc.evaluator[key]=ev;
  }
  doc.loop.read_inputs=[...groups.keys()];
  if (!evaluation) {
    doc.test_evaluator=doc.evaluator;
    doc.improver.batch_size=2*state.tasks.length;
  }
}

function configure(state,base,i,values) {
  const t=state.tasks[0], m=state.method, doc=clone(base);
  if (m==='coevolve') {
    doc.inputs.target.envs=state.tasks.map(item=>item.id);
    if (i===1) doc.improver.batch_size=4*state.tasks.length;
  } else if (t.kind==='env' && m!=='perturb') simulation(doc,state);
  if (isRL(m)) doc.improver.algorithm=m;
  if (m==='titan') doc.improver={file:'ruainfra:improver/presets/torchtitan_sft.yaml',
    preset:'muse_glimmer1_5_30b_sft',demos_input:'demos',gpus:8};
  if (m==='meta') doc.improver.file='ruainfra:improver/presets/meta_harness.yaml';
  if (doc.artifact?.start?.artifact_type==='model') doc.artifact.start.base=values.weights || checkpoint(state.model);
  if (values.root) {
    for (const ev of [doc.evaluator,doc.test_evaluator].filter(Boolean)) {
      ev.root=values.root;
      if (state.goal==='harness') ev.trust_task_verifier=false;
    }
  }
  if (values.harness) doc.artifact.start.harness=values.harness;
  for (const [key,item] of Object.entries(doc.inputs || {})) {
    if (item.path && values[key]) item.path=values[key];
  }
  if (values.obs) doc.inputs.target.private.obs=values.obs.split(/\s*,\s*/);
  if (isEval(state)) {
    for (const evaluator of [doc.evaluator,doc.test_evaluator].filter(Boolean)) {
      const all=evaluator.class_name ? [evaluator] : Object.values(evaluator);
      for (const ev of all) ev.repeat=state.counts[0][1];
    }
  } else {
    doc.loop.max_rounds=state.counts[i][1];
    if (values.obs) {
      const policy=doc.test_evaluator.rollout.loops.find(l=>l.name==='policy');
      policy.round_control.stop_when.max_rounds=state.counts[1][1];
      if (values.task_def) {
        doc.inputs.task_def={path:values.task_def};
        doc.inputs.starts={path:values.starts};
        doc.inputs.target.private.starts='starts';
        // Both evaluators play the same starts. Only the final test uses
        // the success clauses. Keep both dataset inputs out of read_inputs.
        const dataset={class_name:'target-episodes',env_input:'target',task_input:'task_def',starts_input:'starts'};
        policy.evaluator.dataset={...dataset,answer:'task'};
        policy.test_evaluator.dataset={...dataset,answer:'success'};
      }
    }
  }
  // A file: sibling replaces the entire top-level section under v2.
  const changed={file:doc.file};
  for (const key of ['inputs','artifact','evaluator','test_evaluator','improver','loop']) {
    if (JSON.stringify(doc[key]) !== JSON.stringify(base[key])) changed[key]=doc[key];
  }
  return changed;
}

// Emit only mappings, sequences and JSON-quoted strings. User values cannot
// become YAML syntax, file links or extra lines of the Bash here-document.
function yaml(value,indent='') {
  const inline=JSON.stringify(value);
  if (typeof value!=='object' || value===null || !Object.keys(value).length ||
      (Array.isArray(value) && !value.some(v=>typeof v==='object') && inline.length<100)) return inline;
  const lines=Object.entries(value).map(([key,v])=>{
    if (!/^[a-zA-Z_0-9.-]+$/.test(key)) throw Error('Invalid configuration key');
    const left=Array.isArray(value)?'-':key+':';
    const child=yaml(v,indent+'  ');
    return indent+left+(child.startsWith('\n')?'':' ')+child;
  });
  return '\n'+lines.join('\n');
}
export function compile(state) {
  const fields=controls(state);
  if (!state?.tasks.length || state.missing || fields.some(f=>!f.valid)) return null;
  const values=Object.fromEntries(fields.map(f=>[f.key,f.value.trim()]));
  const files=state.runs.map((base,i)=>{
    const doc=state.preset?presetConfig(state,values):configure(state,base,i,values);
    const name=state.runs.length===1?'recipe.yaml':i===0?'harness.yaml':'model.yaml';
    return {name,yaml:yaml(doc).trim(),file:base.file,results:base.results};
  });
  const action = name=>(state.preset?.cli||'ruainfra')+' run --config '+name;
  const launch = name=>state.blocks?.data==='embodiverse'?
    'bash benchmarks/embodiverse/verify.sh serve-all -- '+action(name)+' run.salt=ev-$(date +%s)':action(name);
  const command = ['(', '  set -e', ...files.flatMap(f=>[
    '  recipe=$(mktemp ./roborsi-XXXXXX.yaml)',
    '  cat > "$recipe" <<\'ROBORSI\'',f.yaml,'ROBORSI','  '+launch('"$recipe"')]),')'].join('\n');
  return {files,command,run:files.map(f=>launch(f.name)).join(' &&\n'),
    check:files.map(f=>action(f.name)+' --explain').join(' &&\n')};
}
