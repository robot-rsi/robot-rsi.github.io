// Source paths stay in links and CLI commands. These names describe the runs.
const labels={
  fastrua:{
    stage1_collect:'1 · Collect demonstrations',
    stage2_sft_skyrl:'2 · Supervised fine-tuning · SkyRL',
    stage2_sft_torchtitan:'2 · Supervised fine-tuning · TorchTitan',
    stage3_rl_skyrl:'3 · GRPO · SkyRL',
    stage3_rl_torchtitan:'3 · GRPO · TorchTitan',
  },
  efe_rl:{sanity:'Check the EFE-RL evaluator'},
  efe:{
    '27b':'VLA training with Qwen3.8 27B',
    'coevolve-probe':'Meta-World · Initial evaluation',
    coevolve:'Meta-World · Improve the harness',
    coevolve_model:'Meta-World · Train with the improved harness',
    easy:'Meta-World · Reach and open a drawer',
    'neso/check/libero_spatial':'Neso · LIBERO Spatial',
    'pear/check/libero':'PEAR · LIBERO',
    'pear/check/robodojo':'PEAR · RoboDojo',
    pear_perturb:'PEAR · Scene perturbations',
    pear_unseen:'PEAR · Unseen environments',
    suites:'Multi-environment VLA training',
  },
  liberosim:{
    harness_eval_empty_s2_real2sim:'Evaluate Real2Sim · Empty scene',
    harness_eval_real2sim:'Evaluate Real2Sim · Reference scene',
    harness_loop_empty_s1_codex:'Improve the harness · Video only',
    harness_loop_empty_s2_codex:'Improve the harness · Video and interaction',
    harness_loop_h0:'Improve the initial harness',
    sim_loop:'Check the simulator on CPU',
  },
  qa:{
    arith:'Arithmetic', 'arith-image':'Read expressions from images', chain:'Chained reasoning',
    ledger:'Balance a ledger',
  },
  real_fr3_cube:{
    camera_fit_codex:'Fit a camera to orbit video',
    policy_code_codex:'Regrasp a cube',
    policy_t1_robust_multi_agent_codex:'Multiple boxes · Agent policy',
    policy_t1_robust_multi_baseline:'Multiple boxes · Control baseline',
    policy_t1_robust_single_agent_codex:'Single box · Agent policy',
    policy_t1_robust_single_baseline:'Single box · Control baseline',
    policy_video:'Evaluate a policy against video',
    policy_video_probe:'Probe a policy against video',
    sim_build_codex:'Reconstruct the tabletop scene',
  },
  aspire:{aspire:'Learn and test lifting skills',loop:'Improve lifting skills'},
  autoresearch:{autoresearch:'Optimize training on TinyStories'},
  circle_pack:{alphaevolve:'AlphaEvolve · Pack 26 circles'},
  enpire:{enpire:'Improve a lifting policy','enpire-cam':'Learn from camera frames',reward:'Learn a reward function'},
  neso:{eval_efe:'Evaluate on EFE',eval_libero:'Evaluate on LIBERO Spatial',
    rl:'Train with GRPO on EFE',sft:'Fine-tune on demonstrations'},
  pear:{eval_efe:'Evaluate on EFE',eval_libero:'Evaluate on LIBERO',
    eval_robodojo:'Evaluate on RoboDojo',rl:'Train with GRPO on Meta-World'},
  real2sim2real:{camera_fit:'Fit the camera',sim_build:'Reconstruct a Franka FR3 scene',
    policy_agent:'Improve the agent harness',policy_code:'Improve the control policy'},
};
const scene={
  '':'Reconstruct the scene',empty:'Reconstruct from an empty scene',
  empty_hdf5_video:'Single demonstration',empty_v2:'Multiple demonstrations',
};
const agent={codex:'Codex',opus:'Claude Opus',real2sim:'Real2Sim'};

export function configName(key,file) {
  const name=file.replace(/^configs\/run\//,'').replace(/\.yaml$/,'');
  if (key.endsWith('_baselines')) return {rl:'Train with GRPO',eval:'Evaluate an agent',neso:'Evaluate with Neso'}[name];
  if (key==='liberosim') {
    const match=name.match(/^sim_build(?:_(empty|empty_hdf5_video|empty_v2))?_s([12])_(codex|opus|real2sim)$/);
    if (match) return [scene[match[1]||''],match[2]==='1'?'Video only':'Video and interaction',agent[match[3]]].join(' · ');
  }
  return labels[key]?.[name];
}
