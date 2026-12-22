// Source paths stay in links and CLI commands. These names describe the runs.
const labels={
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
    'gsm8k-sft':'GSM8K · Supervised fine-tuning',gsm8k:'GSM8K · Reinforcement learning',ledger:'Balance a ledger',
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
  neso:{run:'Evaluate on LIBERO Spatial'},
  pear:{run:'Evaluate on LIBERO'},
  real2sim2real:{run:'Reconstruct a Franka FR3 scene'},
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
