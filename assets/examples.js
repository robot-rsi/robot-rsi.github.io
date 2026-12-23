// Picker entries share the builder's compatibility rules and the original
// recipe compiler. Never replace an evaluation with a training preset.
import {compose,example,examples,methods} from './recipes.js?v=55';
import {assemble,fromSource,activeTracks} from './blocks.js?v=55';

// A project may provide several runs and use different methods. Its name
// follows the source configuration, including on reload and after edits.
export const projects={
  neso:'NESO', enpire:'ENPIRE', aspire:'ASPIRE', pear:'PEAR',
  fast:'Fast-RUA', real2sim2real:'Real2Sim2Real',
};
const projectByMethod={
  neso:'neso', enpire:'enpire', camera:'enpire', reward:'enpire',
  aspire:'aspire', validation:'aspire', pear:'pear', perturb:'pear', build:'real2sim2real',
};
export const projectFor=state=>state.preset?.projectId || projectByMethod[state.method];
export const featured={
  sft:[['fast-skyrl','SkyRL','skyrl'],['fast-titan','TorchTitan','titan'],['neso-sft','NESO LoRA','neso'],['fast','SFT + VQA','fast']],
  rl:[['robowild','RoboWild'],['neso-training','NESO'],['tinker','Tinker API'],['titan','EFE · Titan']],
  harness:[['gepa','GEPA'],['meta','MetaHarness'],['aspire','ASPIRE'],['coevolve','GEPA + GRPO']],
  artifact:[['enpire','ENPIRE'],['real2sim2real','Real2Sim2Real'],['policy','FR3 policy','franka'],['offline','LIBERO','libero']],
};

export function recipeExamples(library) {
  const items=[];
  function add(id,name,state,mark=id) {
    if (!state?.tasks.length) throw Error('Missing example '+id);
    items.push({id,name,state,mark,project:projectFor(state),tracks:activeTracks(state)});
  }
  for (const [id,name,track,data,recipe,backend] of [
    ['fast','SFT + VQA','sft','robodojo','fast'],
    ['fast-skyrl','Full SFT · SkyRL','sft','libero','full','skyrl'],
    ['fast-titan','Full SFT · TorchTitan','sft','robocasa','full','titan'],
    ['neso-sft','LoRA SFT · LIBERO-Spatial','sft','neso','lora'],
    ['tinker','SkyRL · Tinker API','rl','episodes','grpo','tinker'],
    ['neso-training','Train on LIBERO-Spatial','rl','spatial','grpo'],
    ['robowild','RoboWild · GRPO','rl','robowild'],
    ['titan','EFE · TorchTitan','rl','efe','grpo','titan'],
    ['rloo','EmbodiedBench · RLOO','rl','embodiedbench','rloo'],
    ['cispo','ALE · CISPO','rl','ale','cispo'],
    ['openrua','OpenRUA · GRPO','rl','openrua'],
    ['embodiverse','EmbodiVerse · GRPO','rl','embodiverse'],
    ['gepa','EFE · GEPA','harness','efe','gepa'],
    ['meta','EFE · MetaHarness','harness','efe','meta'],
    ['policy','FR3 · Code as policy','artifact','grasp','policy'],
  ]) add(id,name,assemble(library,{track,data,recipe,backend}));

  const titles={
    neso:'Evaluate on LIBERO-Spatial',pear:'Evaluate on LIBERO',skyrl:'SkyRL · GRPO',
    enpire:'Policy from state observations',aspire:'Learn and test skills',real2sim2real:'Reconstruct the FR3 scene',
  };
  for (const [id,[name]] of Object.entries(examples))
    add(id,titles[id]||name,fromSource(library,example(library,id)));

  for (const [id,name,method,task,mark] of [
    ['neso-efe','Evaluate on EFE','neso','efe','neso'],
    ['pear-dojo','Evaluate on RoboDojo','pear','robodojo','pear'],
    ['validation','Learn and validate skills','validation','skills','aspire'],
    ['robust','FR3 · Agent as policy','robust','multi','franka'],
    ['camera','FR3 · Camera fitting','fit','camera','franka'],
    ['offline','LIBERO · Video only','offline','kitchen','libero'],
    ['sidecar','LIBERO · Interaction','sidecar','kitchen','libero'],
    ['enpire-vision','Policy from camera frames','camera','lift','enpire'],
    ['reward','Learn a reward function','reward','lift','enpire'],
  ]) {
    const source=library.find(t=>t.id===task);
    add(id,name,compose(methods[method].goal,[source],{method}),mark);
  }
  return items;
}
