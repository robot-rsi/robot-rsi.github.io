"""Training data and tools in the task library. Internal links select a working preset, catalog or source view."""
from html import escape
from urllib.parse import urlencode


def render_support(coverage):
    root = 'https://github.com/williamzhangNU/robo_rsi/'
    tree = root + 'tree/' + coverage['revision'] + '/'
    blob = root + 'blob/' + coverage['revision'] + '/'
    trainer = tree + 'ruainfra/improver/trainer/'
    runtimes = blob + 'ruainfra/api/agent/runtimes/'
    gateway = blob + 'ruainfra/internal/gateway/providers/'
    native = coverage['native']

    def recipe(**params):
        return 'builder.html?' + urlencode(params)

    groups = [
        ('Simulation', 'sim', [
            ('MuJoCo', 'https://mujoco.org/'), ('robosuite', 'https://robosuite.ai/'),
            ('Isaac Sim', 'https://developer.nvidia.com/isaac/sim'), ('ManiSkill', 'https://www.maniskill.ai/'),
            ('AI2-THOR', 'https://ai2thor.allenai.org/'), ('LIBERO Sim', recipe(tasks='kitchen', method='sidecar')),
            ('Custom MuJoCo tasks', recipe(tasks='my-episodes', goal='policy')),
            ('Real2Sim2Real', recipe(framework='real2sim2real')),
        ]),
        ('Agent tasks', 'agent', [
            *[(item['name'], recipe(track='rl', data=key)) for key, item in coverage['collections'].items()],
            ('All collections', '#collections'),
            ('Custom tasks', recipe(tasks='my-harbor', goal='model')),
        ]),
        ('Demonstrations', 'sft', [
            ('Fast-RUA', recipe(track='sft', data='fast')),
            ('GSM8K solutions', recipe(tasks='gsm')),
            ('Labeled episodes', recipe(tasks='my-episodes')), ('Task tables', recipe(tasks='my-tables')),
        ]),

        ('Robot recordings', 'real', [
            ('Franka FR3', 'https://franka.de/franka-research-3'),
            ('RealSense D435', 'https://www.realsenseai.com/product-family/430-series/'),
            ('RGB-D', tree + 'benchmarks/real_fr3_cube'), ('Orbit video', recipe(tasks='camera')),
            ('Regrasp', recipe(tasks='grasp')), ('Single box', recipe(tasks='single')),
            ('Multiple boxes', recipe(tasks='multi')), ('FR3 scene', recipe(tasks='table')),
        ]),
        ('Evaluation', 'video', [
            (f"PEAR · {native['libero']} LIBERO goals", recipe(framework='pear')),
            (f"Neso · {native['spatial']} spatial goals", recipe(framework='neso')),
            (f"RoboDojo · {sum(native['dojo'].values())} layouts", recipe(tasks='robodojo', method='pear')),
            ('PEAR perturbations', recipe(tasks='perturb')),
        ]),
        ('RoboWild robots', 'control', [
            (label, '#tasks?' + urlencode({'source': 'robowild', 'q': label}))
            for label in ('Dexmate', 'Aloha', 'Franka Mobile', 'G1Dex3')
        ]),
        ('Reasoning', 'math', [
            ('Arithmetic', recipe(tasks='arith')), ('Read expressions', recipe(tasks='arith-image')),
            ('Follow a chain', recipe(tasks='chain')), ('Balance a ledger', recipe(tasks='ledger')),
            ('GSM8K', recipe(tasks='gsm8k')),
        ]),
        ('Models', 'compute', [
            ('Qwen3', 'https://huggingface.co/Qwen/Qwen3-0.6B'),
            ('Qwen3.5', 'https://huggingface.co/Qwen/Qwen3.5-4B'),
            ('Qwen3.8', blob + 'benchmarks/efe/configs/run/27b.yaml'),
            ('Muse Glimmer 1.5', recipe(framework='torchtitan')),
        ]),
        ('Training engines', 'compute', [
            ('SkyRL', trainer + 'skyrl'), ('TorchTitan', trainer + 'torchtitan'),
            ('FSDP', 'https://docs.pytorch.org/docs/stable/fsdp.html'),
            ('Megatron', 'https://github.com/NVIDIA/Megatron-LM'),
            ('torchrun', 'https://docs.pytorch.org/docs/stable/elastic/run.html'),
            ('Slurm', 'https://slurm.schedmd.com/'),
            ('LoRA', blob + 'ruainfra/improver/presets/grpo.yaml'),
            ('Continued pretraining', blob + 'ruainfra/improver/trainer/torchtitan/README.md'),
            ('Synchronous RL', blob + 'docs/user-guide/config-reference.md#L386'),
            ('Asynchronous RL', blob + 'benchmarks/efe/configs/run/27b.yaml'),
        ]),
        ('Execution', 'boxes', [
            ('vLLM', 'https://docs.vllm.ai/en/latest/'), ('Docker', 'https://docs.docker.com/'),
            ('Harbor', 'https://docs.harborframework.com/'), ('Bubblewrap', 'https://github.com/containers/bubblewrap'),
            ('Model routing', blob + 'docs/user-guide/vllm-router.md'),
        ]),
        ('Agent runtimes', 'docs', [
            ('Codex', runtimes + 'codex.py'), ('Claude Code', runtimes + 'claude_code.py'),
            ('Terminus 2', runtimes + 'terminus.py'), ('Chat', runtimes + 'chat.py'),
            ('Azure OpenAI', gateway + 'azure.py'), ('ChatGPT', gateway + 'subscription.py'),
            ('Claude', gateway + 'subscription.py'),
        ]),
        ('Extend RoboRSI', 'box', [
            ('Custom plugins', tree + 'examples/custom_plugin'), ('Evaluator blocks', tree + 'benchmarks'),
            ('Recipes', tree + 'recipes'), ('Write a task', blob + 'docs/user-guide/writing-a-task.md'),
            ('Agent interfaces', blob + 'docs/user-guide/agent-interface-injection.md'),
        ]),
    ]
    anchors = {'Simulation': 'data', 'Agent tasks': 'agent-tasks', 'Demonstrations': 'demonstrations',
               'Robot recordings': 'recordings', 'Evaluation': 'evaluation'}
    cards = []
    for name, art, links in groups:
        items = []
        for label, url in links:
            arrow = '↗' if url.startswith('https://') else '→'
            items.append(f'<li><a href="{escape(url)}">{escape(label)} <span aria-hidden="true">{arrow}</span></a></li>')
        anchor = f' id="{anchors[name]}"' if name in anchors else ''
        cards.append(f'<article{anchor}><h3><svg viewBox="0 0 240 155" aria-hidden="true">'
                     f'<use href="assets/scenes.svg?v=40#{art}"/></svg>{escape(name)}</h3>'
                     f'<ul>{"".join(items)}</ul></article>')
    return '\n        '.join(cards)
