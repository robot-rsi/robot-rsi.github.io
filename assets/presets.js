// Keep the source, data contract and launch instructions together. These revisions
// use different configuration formats. A v1 recipe cannot inherit a v2 file.
export const collectionRevision='fb76c219eb46ccb6e55c5e432d597dea68b7d472';
export const fastRevision='78d46f238197bb6057973912406e935551610be4';
const fastDir='recipes/experimental/fastrua_sft';
export const collections={
  efe:['EFE · Harbor',3],
  robowild:['RoboWild',1],
  openrua:['OpenRUA',3],
  embodiedbench:['EmbodiedBench',3],
  embodiverse:['EmbodiVerse L1',1],
  ale:['ALE Robotics',1],
};

export function fastPreset() {
  return {revision:fastRevision,file:fastDir+'/configs/run/sft.yaml',results:fastDir+'/runs/sft',
    fields:[['demos','Embodied demonstrations',fastDir+'/data/embodied_sharerua'],
      ['vqa','Visual questions and answers',fastDir+'/data/vqa_sharerua']]};
}
export function collectionPreset(id,harness,titan) {
  const project='benchmarks/'+id;
  const example='examples/own_harness_rsi';
  const file=harness?example+'/run.yaml':'recipes/experimental/'+id+'_baselines/rl.yaml';
  const fields=[['root','Harbor tasks',id==='efe'?'runs/efe-source/tasks':'runs/'+id+'-tasks'],
    ['splits','Split folder',project+'/splits']];
  if (harness) fields.push(['harness','Starting harness',example+'/starter_harness']);
  if (titan) fields.push(['weights','Local weights','assets/hf/Muse-Glimmer-1.5-30B']);
  return {revision:collectionRevision,file,results:harness?example+'/runs':'runs',project,fields};
}

// Earlier RoboRSI releases have their own CLI, inheritance syntax and plugins.
export const tinkerRevision='c9c1f9469d89643bcc33a0ae91bef86476811c25';
export const nesoRevision='dabc16cc817195c3f3621e81ca7fc66010668799';
export function trainingPreset(b) {
  const cli='python -m roborsi';
  if (b.recipe==='neso') return {
    cli,revision:nesoRevision,file:'tasks/efe/configs/run/neso/stage5_rl_run4.yaml',
    results:'runs/neso/results',rounds:1,fields:[['weights','NESO Stage 4 checkpoint','assets/neso-stage4']],
  };
  if (b.backend!=='tinker') return null;
  const sft=b.track==='sft',mw=b.data==='episodes';
  const name=mw?'efe/configs/run/easy':sft?'qa/configs/run/gsm8k-sft':'qa/configs/run/gsm8k';
  return {cli,revision:tinkerRevision,file:'tasks/'+name+'.yaml',results:mw?'tasks/efe/runs':'tasks/qa/runs',
    rounds:mw?1:sft?3:6,fields:sft?[['demos','Demonstrations','tasks/qa/runs/qa/gsm8k/demos']]:[]};
}

// The Meta-World source file refers to a prepared target directory. Embed
// the selected environments instead so copying YAML also copies the tasks.
function metaWorldConfig(state,control) {
  const evaluator={class_name:'efe:EfePlay',env_input:'target',
    agent:{runtime:{class_name:'efe:EfeChat',max_tokens:4096}},image:'roborsi-efe-mw:0.6.0',repeat:16};
  return {
    runtime:{seed:0,results_root:state.preset.results,image:'roborsi-efe:0.6.0',
      model:{class_name:'skyrl',box:'9b',thinking:false}},
    fixed_inputs:{target:{artifact_type:'efe:EfeTarget',private:{},envs:state.tasks.map(t=>t.id),train:2,val:1,test:1}},
    pipeline:{loop_order:['model']},
    loops:{model:{
      improved_artifact:{start_version:{artifact_type:'model',base:'Qwen/'+state.model}},read_inputs:['target'],
      methods:{improver:{class_name:'grpo',epochs:2,lr:5e-5,rank:32},evaluator,test_evaluator:evaluator},
      round_control:{...control,accept_rule:{class_name:'better-by',min_gain:0},start_from:'latest',improver_history:'none'},
    }},
  };
}

export function presetConfig(state,values) {
  const {preset,blocks:b,counts}=state;
  if (preset.revision===nesoRevision || preset.revision===tinkerRevision) {
    const control={stop_when:{max_rounds:counts[0][1]}};
    if (b.data==='episodes') return metaWorldConfig(state,control);
    const model={round_control:control};
    const doc={base:[preset.file],loops:{model}};
    if (b.recipe==='neso') {
      doc.runtime={results_root:preset.results,registry:'runs/neso/registry'};
      model.improved_artifact={start_version:{base:values.weights}};
    } else if (state.params.demos) doc.fixed_inputs={demos:{path:values.demos}};
    return doc;
  }
  if (preset.revision===fastRevision) {
    const doc={use:preset.file};
    if (state.params.demos) doc.fixed_inputs={demos:{artifact_type:'demos',path:values.demos}};
    if (state.params.vqa) doc.loops={model:{improver:{vqa_demos_path:values.vqa}}};
    return doc;
  }
  const harness=b.track==='harness';
  const doc={file:preset.file,inputs:{splits:{path:values.splits}}};
  const agent={agent_harness:{class_name:'codex'}};
  const evaluator={file:preset.project+'/blocks/evaluator/'+b.data+'.yaml',root:values.root};
  if (harness) {
    const worker={...agent,model:'gateway/gpt-6-luna'};
    doc.artifact={start:{artifact_type:'agent',...worker,harness:values.harness}};
    doc.evaluator=evaluator;
    // Harness-RSI uses the improver packaged with the example (GEPA).
    const name=b.recipe==='meta'?'meta_harness':'gepa';
    doc.improver={file:'ruainfra:improver/presets/'+name+'.yaml',agent:worker,timeout_sec:2400};
  } else {
    // An override replaces the complete evaluator. Keep the Codex context
    // limits and inherit the same task root for the test split.
    agent.agent_harness.web_search='disabled';
    agent.agent_harness.config={model_context_window:65536,model_auto_compact_token_limit:b.data==='robowild'?32768:49152};
    doc.evaluator={...evaluator,agent};
    doc.test_evaluator='inherit';
    doc.artifact={start:{artifact_type:'model',base:values.weights || 'Qwen/'+state.model}};
    if (b.backend==='titan') {
      // Full checkpoints require a managed server. An external LoRA server
      // would keep scoring the original weights after each update.
      doc.run={seed:b.data==='ale'?73:0,results_root:preset.results,
        model:{class_name:'vllm',managed:true,launch:{tensor_parallel_size:2,max_model_len:65536},
          max_tokens:16384,temperature:1}};
      doc.improver={file:'ruainfra:improver/presets/torchtitan_rl.yaml',preset:'muse_glimmer1_5_30b_mm_rl',
        gpus:8,steps:1,seq_len:65536,max_rollout_tokens:65536};
    } else if (b.recipe!=='grpo') {
      doc.improver={file:'ruainfra:improver/presets/grpo.yaml',algorithm:b.recipe,max_seq_len:65536};
      if (collections[b.data][1]===1) doc.improver.steps=1;
    }
  }
  doc.loop={max_rounds:counts[0][1],name:harness?'harness':'model'};
  return doc;
}
