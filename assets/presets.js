import {templates} from './collection-sources.js?v=55';
import {nesoConfig} from './neso-source.js?v=55';
// Keep the source, data contract and launch instructions together. These revisions
// use different configuration formats. A v1 recipe cannot inherit a v2 file.
export const collectionRevision='fb76c219eb46ccb6e55c5e432d597dea68b7d472';
// The worker can change while the coding agent that proposes updates stays fixed.
export const harnessRuntime={codex:'codex',claude:'claude-code',terminus:'terminus-2',chat:'chat'};
export const collections={
  efe:['EFE · Harbor',3],
  robowild:['RoboWild',1],
  openrua:['OpenRUA',3],
  embodiedbench:['EmbodiedBench',3],
  embodiverse:['EmbodiVerse L1',1],
  ale:['ALE Robotics',1],
};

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
// The 0.8 recipes name a demos input. Emit the loader's resolved v2 form
// so the training directory is mounted as a Demos artifact at the repo root.
export const sftRevision='98e190a908db0a14286e0820e62c2c2071e59f6c';
function supervisedPreset(b) {
  const neso=b.recipe==='lora';
  const project=neso?'recipes/experimental/neso':'recipes/fastrua';
  const backend=b.backend==='titan'?'torchtitan':'skyrl';
  const fields=[['demos','Training demos','runs/roborsi-data/'+b.data]];
  if (b.recipe==='fast') fields.push(['vqa','VQA demos','runs/roborsi-data/vqa']);
  return {revision:sftRevision,project,projectId:b.data==='neso'?'neso':'fast',fields,
    file:project+(neso?'/sft.yaml':'/stage2_sft_'+backend+'.yaml'),
    results:neso?'runs':'runs/fastrua/stage2_sft'};
}
function supervisedConfig(s,paths) {
  const neso=s.blocks.recipe==='lora';
  const model={class_name:'vllm',temperature:1,top_p:0.95,tool_images:true,
    ...neso?{max_tokens:16384,reasoning_effort:'medium',thinking:true,thinking_token_budget:8192,top_k:20}:
      {max_tokens:8192,chat_template:'qwen35_keep_think',context_window:65536,reasoning_parser:'qwen3',thinking:false,tool_call_parser:'qwen3_coder'}};
  const doc={
    run:{results_root:s.preset.results,seed:neso?0:42,model:{policy:model,model}},
    inputs:{demos:{artifact_type:'demos',path:paths.demos}},
    artifact:{artifact_type:'model',start:{artifact_type:'model',base:'Qwen/'+s.model}},
    improver:{kind:'sft',model:'policy',demos:'demos',learning_rate:1e-5},
    loop:{max_rounds:1,name:neso?'model':'sft',read_inputs:['demos']},
  };
  if (neso) {
    // A local demonstration run has no held-out Harbor split.
    Object.assign(doc.improver,{trainer:{kind:'skyrl',strategy:'fsdp'},epochs:1,steps:1,batch_size:8,lora_rank:32,max_seq_len:24576});
    doc.gate={rule:{kind:'keep-latest'}};
  } else {
    const trainer=s.blocks.backend==='titan'?(paths.vqa?{kind:'torchtitan'}:'torchtitan'):
      {kind:'skyrl',strategy:'fsdp',freeze_vision:true,vqa_loss_weight:0.5,vqa_thinking:true};
    if (paths.vqa) trainer.vqa_demos_path=paths.vqa;
    Object.assign(doc.improver,{trainer,epochs:1,steps:1,batch_size:8,max_seq_len:32768,
      lora_rank:0,train_on:'last',checkpoint:{interval:1}});
    doc.gate={rule:{kind:'keep-latest'},keep_last:2};
  }
  return doc;
}
export function trainingPreset(b) {
  if (b.track==='sft' && b.data!=='fast') return supervisedPreset(b);
  const cli='python -m roborsi';
  if (b.track==='rl' && b.data==='spatial' && b.recipe==='grpo') return {
    cli,projectId:'neso',revision:nesoRevision,file:'tasks/efe/configs/run/neso/stage5_rl_run4.yaml',
    results:'runs/neso/results',rounds:1,fields:[],
  };
  if (b.backend!=='tinker') return null;
  return {cli,revision:tinkerRevision,file:'tasks/efe/configs/run/easy.yaml',results:'tasks/efe/runs',
    rounds:1,fields:[]};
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
  if (preset.revision===sftRevision) return supervisedConfig(state,values);
  if (preset.revision===nesoRevision || preset.revision===tinkerRevision) {
    const round_control={stop_when:{max_rounds:counts[0][1]}};
    if (preset.revision===tinkerRevision) return metaWorldConfig(state,round_control);
    const doc=structuredClone(nesoConfig);
    Object.assign(doc.loops.model.round_control,round_control);
    return doc;
  }
  const harness=b.track==='harness';
  const doc={...templates[preset.file],inputs:{splits:{path:values.splits}}};
  const agent={agent_harness:{class_name:'codex'}};
  const evaluator={...templates[preset.project+'/blocks/evaluator/'+b.data+'.yaml'],root:values.root};
  if (harness) {
    const worker={...agent,model:'gateway/gpt-6-luna'};
    doc.artifact={start:{artifact_type:'agent',...worker,
      agent_harness:{class_name:harnessRuntime[b.base]},harness:values.harness}};
    doc.evaluator=evaluator;
    // Harness-RSI uses the improver packaged with the example (GEPA).
    const name=b.recipe==='meta'?'meta_harness':'gepa';
    doc.improver={...templates['ruainfra:improver/presets/'+name+'.yaml'],agent:worker,timeout_sec:2400};
  } else {
    // An override replaces the complete evaluator. Keep the Codex context
    // limits and inherit the same task root for the test split.
    agent.agent_harness.web_search='disabled';
    agent.agent_harness.config={model_context_window:65536,model_auto_compact_token_limit:b.data==='robowild'?32768:49152};
    doc.evaluator={...evaluator,agent};
    doc.test_evaluator=doc.evaluator;
    doc.artifact={start:{artifact_type:'model',base:values.weights || 'Qwen/'+state.model}};
    if (b.backend==='titan') {
      // Full checkpoints require a managed server. An external LoRA server
      // would keep scoring the original weights after each update.
      doc.run={seed:b.data==='ale'?73:0,results_root:preset.results,
        model:{class_name:'vllm',managed:true,launch:{tensor_parallel_size:2,max_model_len:65536},
          max_tokens:16384,temperature:1}};
      doc.improver={...templates['ruainfra:improver/presets/torchtitan_rl.yaml'],preset:'muse_glimmer1_5_30b_mm_rl',
        gpus:8,steps:1,seq_len:65536,max_rollout_tokens:65536};
    } else if (b.recipe!=='grpo') {
      doc.improver={...templates['ruainfra:improver/presets/grpo.yaml'],algorithm:b.recipe,max_seq_len:65536};
      if (collections[b.data][1]===1) doc.improver.steps=1;
    }
  }
  doc.loop={max_rounds:counts[0][1],name:harness?'harness':'model'};
  return doc;
}
