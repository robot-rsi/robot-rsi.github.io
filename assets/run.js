import {fastRevision,nesoRevision,tinkerRevision} from './presets.js?v=45';
import {revision} from './catalog.js?v=33';
import {controls} from './compiler.js?v=45';
import {checkpoint,isRL,isEval} from './recipes.js?v=42';

const repo='https://github.com/williamzhangNU/robo_rsi';
export const sourceUrl=(path,rev=revision)=>repo+'/blob/'+rev+'/'+path;
export function downloadLink(link,file) {
  link.download=file.name;
  link.href='data:text/yaml;charset=utf-8,'+encodeURIComponent(file.yaml+'\n');
  (link.querySelector('span')||link).textContent=file.name;
}
export function install(pkg='',extras='',harbor=false,rev=revision) {
  const clone=document.querySelector('#clone-command').textContent.trim();
  return {clone:clone+'\ngit checkout --detach '+rev,
    install:['[ -d .venv ] || uv venv -p 3.11 .venv','source .venv/bin/activate',
      'uv pip install -c tools/ci-constraints.txt -e '+(extras?'".['+extras+']"':'.')+(pkg?' -e '+pkg:''),
      ...(harbor?['uv tool install harbor==0.26.0']:[]),'ruainfra --version'].join('\n')};
}
export function inspect(root) {
  return 'latest=$(ls -dt '+root+'/run-*/ | head -n 1)\nruainfra graph "$latest"';
}
const quoted=v=>"'"+v+"'";
// Each archived example uses the loader, checkpoints and trainer it shipped with.
function trainingSetup(s,base) {
  const {revision:rev,paths}=base;
  const {clone}=install('','',false,rev);
  const version='python -m roborsi --version';
  if (rev===nesoRevision) {
    return {...base,clone,project:'tasks/efe',
      install:['source "${SKYRL_ENV:?Set SKYRL_ENV}/bin/activate"',
        'uv pip install -e . -e std -e tasks/efe -e trainers/skyrl',
        '[ -d .venv ] || uv venv --python 3.12 .venv','uv pip install --python .venv/bin/python -e . -e std -e tasks/efe',version].join('\n'),
      trainer:sourceUrl('trainers/skyrl/docker/Dockerfile','c0e2dd17f2a1aaeab8f10c7f6098f6cb3115fdf5'),
      installNote:'Set SKYRL_ENV to a prepared SkyRL Megatron environment with patches 0001–0018. Use the linked build instructions for the training environment.',
      needs:['8 GPUs · Megatron','Managed vLLM','Docker · Codex + LIBERO','Stage 4 weights'],
      build:'bash docker/build.sh efe --only none --only codex --only suite/libero',
      notes:['Point Settings to the local Stage 4 checkpoint. The recipe includes 500 training starts and four validation starts.'],
      commands:['test -f '+quoted(paths.weights+'/config.json')]};
  }
  const mw=s.blocks.data==='episodes',sft=s.blocks.track==='sft';
  const project=mw?'tasks/efe':'tasks/qa';
  const server='std/roborsi_std/model/skyrl_box/start.sh';
  const prepare='python -m qa.gen gsm8k tasks/qa/runs/qa/gsm8k --src "${GSM8K_SRC:?Set GSM8K_SRC}"';
  return {...base,clone,project,
    install:['[ -d .venv ] || uv venv --python 3.12 .venv','source .venv/bin/activate',
      'uv pip install -e . -e "std[skyrl]" -e '+(mw?project:'"tasks/qa[gsm8k]"')+' tinker==0.27.2',version].join('\n'),
    needs:['SkyRL · Tinker SDK 0.27.2',mw?'H200 · Docker':'GPU · Bubblewrap'],
    build:mw?'bash docker/build.sh efe --only none --only suite/mw':'',
    notes:mw?[]:['Set GSM8K_SRC to the folder containing SkyRL’s train.parquet and validation.parquet.',
      ...(sft && s.params.demos?['The Tinker API example reads demos.jsonl in the selected demonstration folder.']:[])],
    commands:mw?[]:[prepare+(sft && !s.params.demos?' --demos 1024':'')],
    serverNote:'Run the pinned SkyRL server in another terminal on the GPU host. The Tinker SDK connects to port 8000 and the sampler uses port 8001.',
    serve:'bash '+server+' '+(mw?'9b':'arith-own'),trainer:sourceUrl(server,rev)};
}
function presetSetup(s) {
  const {revision:rev,project}=s.preset;
  const paths=Object.fromEntries(controls(s).map(f=>[f.key,f.value.trim()]));
  const base={revision:rev,paths,notes:[],commands:[]};
  if (rev===tinkerRevision || rev===nesoRevision) return trainingSetup(s,base);
  if (rev===fastRevision) {
    const setup=install('','skyrl',false,rev);
    return {...base,...setup,project:'recipes/experimental/fastrua_sft',
      install:'source "${FASTRUA_WORK:?Set FASTRUA_WORK}/skyrl/.venv/bin/activate"\nruainfra --version',
      quickstart:'recipes/experimental/fastrua_sft_gen/COLLABORATOR_QUICKSTART.md',
      needs:['SkyRL','Slurm · 2 nodes × 8 GPUs','ShareRUA demonstrations + VQA'],
      notes:['Use the verified rollouts from stage 3 and the visual questions prepared in step 7. Set both paths in Settings or place the data in the folders below.'],
      commands:['test -d '+quoted(paths.demos)+' && test -d '+quoted(paths.vqa)]};
  }
  const harness=s.goal==='harness',id=s.blocks.data,titan=s.blocks.backend==='titan';
  const setup=install('',harness?'':titan?'torchtitan,hf':'skyrl',true,rev);
  setup.install=setup.install.replace('uv tool install harbor', 'uv tool install --exclude-newer 2026-11-20T00:00:00Z harbor');
  const needs=['Docker + Harbor',...(harness?['Codex','Azure OpenAI']:titan?['TorchTitan · 8 GPUs','Managed vLLM']:['SkyRL','GPU + vLLM'])];
  const {commands,notes}=base;
  if (titan) {
    notes.push('Install the TorchTitan RL environment and vLLM on one eight-GPU host. RoboRSI restarts vLLM for each full checkpoint.');
    commands.push('hf download meta-models/Muse-Glimmer-1.5-30B --local-dir '+quoted(paths.weights));
  }
  if (harness) notes.push('Set AZURE_OPENAI_ENDPOINT and AZURE_API_KEY for a gateway with the gpt-6-luna deployment.');
  if (s.params.root) notes.push('Use converted Harbor tasks with matching train and validation splits.');
  else if (id==='efe') {
    notes.push('Set EFE_REPO to the Embodied First Exam Git URL. Authenticate with the registry for the simulator images.');
    commands.push('export EFE_HOME="$PWD/runs/efe-source"','bash benchmarks/efe/verify.sh fetch');
  } else {
    commands.push('export '+id.toUpperCase()+'_TASKS="$PWD/'+paths.root+'"','bash '+project+'/verify.sh fetch');
  }
  if (id==='robowild') notes.push('Set ROBOWILD_RUNTIME to the simulator image by digest and reserve an RTX device with ROBOWILD_GPU.');
  if (id==='embodiedbench') notes.push('Reserve a GPU for the navigation simulator.');
  if (id==='embodiverse') notes.push('Set EMBODIVERSE_MANIFEST for conversion. Configure OPERATOR and CONNECTION_FILE for the host bridge before starting the run.');
  return {...base,...setup,project,needs};
}
function prerequisites(s) {
  if (s.preset) return presetSetup(s);
  const t=s.tasks[0],key=s.method,harbor=s.runs[0].backend==='harbor';
  const sky=isRL(key) || ['sft','coevolve'].includes(key);
  const extras=['sim','policy',...(sky?['skyrl']:[]),...(t.kind==='demos'?['hf']:[]),...(key==='titan'?['torchtitan']:[])];
  const pkg=t.kind==='harbor'?'':s.runs[0].file.split('/').slice(0,2).join('/');
  const needs=[harbor?'Docker + Harbor':'Bubblewrap'];
  if (sky) needs.push('SkyRL');
  if (key==='titan') needs.push('TorchTitan · 8 GPUs');
  else if (key==='coevolve'||(t.kind==='env' && sky)) needs.push('4 training GPUs');
  else if (s.goal==='model'||isEval(s)||key==='autoresearch') needs.push('GPU');
  const paths=Object.fromEntries(controls(s).map(f=>[f.key,f.value.trim()]));
  const commands=[],notes=[];
  let project=pkg;
  let flags='';
  if (pkg==='recipes/experimental') project=pkg+'/'+s.runs[0].file.split('/')[2];
  if (key==='build') project='benchmarks/real_fr3_cube';
  if (t.kind==='harbor') {
    const from=t.base.split('/')[0];
    if (t.id==='my-harbor' || s.params.root) notes.push('Use existing Harbor task directories and a matching splits.toml.');
    else if (from==='efe') {
      commands.push('export EFE_HOME="$PWD/runs/efe-source"','bash benchmarks/efe/verify.sh fetch',
        'test -d '+quoted(paths.root)+' || ln -sT "$EFE_HOME/tasks" '+quoted(paths.root));
    } else commands.push(from.toUpperCase()+'_TASKS="$PWD/'+paths.root+'" bash benchmarks/'+from+'/verify.sh fetch');
    if (t.id==='nav') notes.push('The navigation simulator also uses a GPU.');
  }
  if (project==='benchmarks/efe') {
    if (key==='coevolve' || key==='neso') flags=' --image codex';
    notes.push('Set RR_SUITE_REGISTRY for the EFE images. The YAML supplies the episode starts.');
    if (s.tasks.some(t=>t.id.startsWith('arc/'))) notes.push('RoboARC requires an RT-capable GPU.');
    if (s.tasks.some(t=>t.id.startsWith('vlb/'))) notes.push('VLABench needs the private image.');
    if (t.id==='robodojo') notes.push('The eight Isaac simulations each use a GPU alongside the model server.');
  }
  if (project==='benchmarks/qa') {
    const name=t.kind==='demos'?'gsm8k':t.id;
    let args=['ledger','chain'].includes(name)?' --train 16':'';
    if (name==='gsm8k') {
      notes.push('Set GSM8K_SRC to the folder with train.parquet and validation.parquet.');
      args=' --src "${GSM8K_SRC:?Set GSM8K_SRC}"';
      if (t.id==='gsm' && !s.params.demos) args+=' --demos 1024';
      if (t.kind==='demos' && s.params.demos) notes.push('Supply demos.jsonl or an rr-demos/2 directory. GSM8K supplies validation and test questions.');
    }
    commands.push('python -m qa.gen '+name+' benchmarks/qa/runs/qa/'+name+args);
    if (t.kind==='demos') notes.push('The gateway starts vLLM for validation. Install vLLM on the training host.');
    if (key==='titan') {
      notes.push('Use the pinned TorchTitan VLM environment with FlashAttention 3 and a compatible vLLM build.');
      commands.push('hf download meta-models/Muse-Glimmer-1.5-30B --local-dir '+quoted(paths.weights));
    }
  }
  if (t.kind==='kitchen') {
    notes.push('Export the kitchen with LIBERO and robosuite 1.4.0 installed.');
    commands.push('ruainfra-liberosim export-libero --out /tmp/libero-cache',
      'LIBERO_EXPORT_CACHE=/tmp/libero-cache ruainfra import --block libero-kitchen benchmarks/liberosim/configs/data/sets.yaml libero-kitchen.data.source=libero');
  }
  if (t.kind==='scene') {
    notes.push('Place the FR3 recordings in Archive.zip at the repository root.');
    commands.push('ruainfra import --block real-fr3-cube benchmarks/real_fr3_cube/configs/data/sets.yaml');
  }
  if (t.kind==='orbit') {
    const base=s.runs[0], ref=base.inputs.ref_sim.path;
    notes.push('Set ORBIT_VIDEO and ORBIT_MASKS to the video and SAM2 label file. Place the reconstructed scene in '+ref+'.');
    commands.push('python -m real_fr3_cube.camera_fit prep --video "${ORBIT_VIDEO:?Set ORBIT_VIDEO}" --masks "${ORBIT_MASKS:?Set ORBIT_MASKS}" --out '+ref.slice(0,ref.lastIndexOf('/')),
      'python -m real_fr3_cube.camera_fit init-h0 --sim '+ref+' --out '+base.artifact.start.path);
  }
  if (['regrasp','boxes'].includes(t.kind)) {
    notes.push('Set BUILT_SIM to the reconstructed FR3 scene. Skip generation if these directories already exist.');
    const args=' --built "${BUILT_SIM:?Set BUILT_SIM}" --sim-out '+quoted(paths.sim)+' --target-out '+quoted(paths.target);
    commands.push(t.kind==='boxes'?'python -m real_fr3_cube.prep.robust_val --box-counts '+(t.id==='single'?'1':'2,3')+args:
      'python -m real_fr3_cube.target'+args+' --dev-out '+quoted(paths.dev));
  }
  if (t.kind==='episodes' || t.kind==='skills') {
    const own=t.source==='own'||Object.keys(s.params).some(k=>k!=='obs');
    if (t.kind==='episodes') {
      notes.push('Use train and val episode folders with info.yaml and a separate labels.json keyed by episode ID.');
      if (s.goal==='policy') notes.push(paths.task_def?
        'Use task.yaml and compatible train, val and test starts. The task and simulator must agree on the horizon.':
        'The target needs task.yaml, start splits, policy observations and the signals read by the reward.');
      if (key==='camera') notes.push('Include camera frames, test episodes and a target that records the same camera.');
    } else notes.push('Each ASPIRE table supplies tasks, base simulators, settings and trajectory data.');
    if (!own) {
      notes.push('For Lift, set LEGACY to an installed v0.7-legacy-archive checkout. Its runs directory must point to '+project+'/runs in this checkout.');
      const prefix='(cd "${LEGACY:?Set LEGACY}" && python -m roborsi import ';
      if(t.kind==='episodes') {
        commands.push(prefix+'--block policy-agent tasks/franka_lift/configs/data/sets.yaml)');
        const root=project+'/runs/lift/';
        const camera=key==='camera';
        if(paths.target) commands.push('python -m ruainfra.api.artifact.policy target --sim '+root+(camera?'gt-agentview':'gt')+
          ' --setting '+root+'policy-agent/setting --test '+root+'policy-agent/test --out '+paths.target);
        commands.push('python -m enpire.prep --sim '+root+'gt --policy "$LEGACY/tasks/franka_lift/franka_lift/oracle" --out '+
          paths.episodes.slice(0,-9)+' --starts 32'+(camera?' --test-starts 32 --camera agentview --camera-sim '+root+'gt-agentview':''));
      } else {
        commands.push(prefix+'--block lift-b --block lift-c --block lift-d --block lift-e tasks/franka_lift/configs/data/sets.yaml && roborsi-sim --run runs/harness prepare-tasks)');
        if (paths.test_tasks) commands.push(prefix+'--block lift-f --block lift-g tasks/franka_lift/configs/data/sets.yaml && roborsi-sim --run runs/harness-test prepare-tasks --train --val f g)');
      }
    }
  }
  if (key==='autoresearch') {
    flags=' --image gpu --image gpu-agent';
    commands.push('python -m autoresearch.data '+s.runs[0].inputs.data.path);
  }
  if (key==='coevolve' || s.runs[0].server==='chatgpt') notes.push('Configure the Codex gateway with a ChatGPT login on the host.');
  if (s.runs[0].server==='azure' || s.runs[0].server?.class_name==='azure') notes.push('Set AZURE_OPENAI_ENDPOINT and AZURE_API_KEY for the model gateway.');
  if (s.runs[0].server==='claude') notes.push('Configure Claude Code access on the host.');
  if (key==='neso' && t.kind==='harbor') notes.push('Use only tasks with ee_delta actions.');
  const build=harbor && project?'bash docker/build.sh '+project.split('/').pop()+flags:'';
  return {...install(project,extras.join(','),harbor),needs,paths,commands,notes,build,project};
}
export function plan(s) {
  const steps=prerequisites(s);
  if (s.preset?.cli) return steps;
  const role=s.method;
  if (s.blocks?.backend!=='titan' && (isEval(s)||isRL(role)||role==='coevolve')) {
    const lora=!isEval(s);
    let flags=lora?' --enable-lora --max-lora-rank 32':' --max-model-len 260096';
    if (s.tasks[0].kind==='harbor' && lora) flags+=' --max-model-len 65536';
    if (role==='pear' || role==='perturb') flags+=' --chat-template ruainfra/internal/gateway/providers/vllm/qwen38_keep_think.jinja';
    if (role==='neso') flags=' --tool-call-parser qwen3_coder --reasoning-parser qwen3 --chat-template ruainfra/internal/gateway/providers/vllm/qwen35_keep_think.jinja --max-model-len 65536';
    steps.serve=(lora?'VLLM_ALLOW_RUNTIME_LORA_UPDATING=True ':'')+'vllm serve '+checkpoint(s.model)+' --host 127.0.0.1 --port 8001'+flags;
    steps.connect='export VLLM_BASE_URL=http://127.0.0.1:8001';
  }
  return steps;
}
