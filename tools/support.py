"""One list of training tools and data for the homepage and task library."""
from html import escape
from urllib.parse import urlencode


def render_support(coverage, *, home=False):
    root = 'https://github.com/williamzhangNU/robo_rsi/'
    tree = root + 'tree/' + coverage['revision'] + '/'
    blob = root + 'blob/' + coverage['revision'] + '/'
    trainer = tree + 'ruainfra/improver/trainer/'
    runtimes = blob + 'ruainfra/api/agent/agent_harness/'
    gateway = blob + 'ruainfra/internal/gateway/providers/'
    native = coverage['native']

    def recipe(**params):
        return 'builder.html?' + urlencode(params)

    groups = [
        ('Simulation', 'sim', [
            ('MuJoCo', 'https://mujoco.org/'), ('Isaac Sim', 'https://developer.nvidia.com/isaac/sim'),
            ('robosuite', 'https://robosuite.ai/'), ('ManiSkill', 'https://www.maniskill.ai/'),
            ('AI2-THOR', 'https://ai2thor.allenai.org/'), ('LIBERO Sim', recipe(tasks='kitchen', method='sidecar')),
            ('Real2Sim2Real', recipe(framework='real2sim2real')),
        ]),
        ('Agent tasks', 'agent', [
            *[(item['name'], '#configs?source=efe_rl' if key == 'efe_rl' else recipe(track='rl', data=key))
              for key, item in coverage['collections'].items()],
            ('All collections', '#collections'),
        ]),
        ('Demonstrations', 'sft', [
            ('NESO-18K', recipe(track='sft', data='neso', recipe='lora')),
            ('LIBERO', recipe(track='sft', data='libero')),
            ('RoboCasa', recipe(track='sft', data='robocasa')),
            ('RoboDojo', recipe(track='sft', data='robodojo')),
            ('RoboTwin', recipe(track='sft', data='robotwin')),
        ]),
        ('Robot recordings', 'real', [
            ('Franka FR3', 'https://franka.de/franka-research-3'),
            ('RealSense D435', 'https://www.realsenseai.com/product-family/430-series/'),
            ('RGB-D', tree + 'recipes/experimental/real_fr3_cube'), ('Orbit video', recipe(tasks='camera')),
            ('Regrasp', recipe(tasks='grasp')), ('Single box', recipe(tasks='single')),
            ('Multiple boxes', recipe(tasks='multi')), ('FR3 scene', recipe(tasks='table')),
        ]),
        ('Models', 'model', [
            ('Qwen3', 'https://huggingface.co/Qwen/Qwen3-0.6B'),
            ('Qwen3.5', 'https://huggingface.co/Qwen/Qwen3.5-4B'),
            ('Qwen3.8', blob + 'benchmarks/efe/configs/run/27b.yaml'),
            ('Muse Glimmer 1.5', recipe(track='rl', data='efe', backend='titan')),
        ]),
        ('Training engines', 'compute', [
            ('SkyRL', trainer + 'skyrl'), ('TorchTitan', trainer + 'torchtitan'),
            ('SkyRL + Tinker', recipe(track='rl', data='episodes', recipe='grpo', backend='tinker')),
            ('FSDP', 'https://docs.pytorch.org/docs/stable/fsdp.html'),
            ('Megatron', 'https://github.com/NVIDIA/Megatron-LM'),
            ('torchrun', 'https://docs.pytorch.org/docs/stable/elastic/run.html'),
            ('Slurm', 'https://slurm.schedmd.com/'),
            ('LoRA', blob + 'ruainfra/improver/presets/grpo.yaml'),
            ('Continued pretraining', blob + 'ruainfra/improver/trainer/torchtitan/README.md'),
            ('Synchronous RL', blob + 'docs/user-guide/config-reference.md#L342'),
            ('Asynchronous RL', blob + 'benchmarks/efe/configs/run/27b.yaml'),
        ]),
        ('Agent runtimes', 'docs', [
            ('Codex', runtimes + 'codex.py'), ('Claude Code', runtimes + 'claude_code.py'),
            ('Terminus 2', runtimes + 'terminus.py'), ('Chat', runtimes + 'chat.py'),
            ('Azure OpenAI', gateway + 'azure.py'), ('ChatGPT', gateway + 'subscription.py'),
            ('Claude', gateway + 'subscription.py'),
        ]),
        ('Execution', 'boxes', [
            ('vLLM', 'https://docs.vllm.ai/en/latest/'), ('Docker', 'https://docs.docker.com/'),
            ('Harbor', 'https://docs.harborframework.com/'), ('Bubblewrap', 'https://github.com/containers/bubblewrap'),
            ('Model routing', blob + 'docs/user-guide/vllm-router.md'),
        ]),
        ('RoboWild robots', 'control', [
            (label, '#tasks?' + urlencode({'source': 'robowild', 'q': label}))
            for label in ('Dexmate', 'Aloha', 'Franka Mobile', 'G1Dex3')
        ]),
        ('Evaluation', 'video', [
            (f"PEAR · {native['libero']} LIBERO goals", recipe(framework='pear')),
            (f"Neso · {native['spatial']} spatial goals", recipe(framework='neso')),
            (f"RoboDojo · {sum(native['dojo'].values())} layouts", recipe(tasks='robodojo', method='pear')),
            ('PEAR perturbations', recipe(tasks='perturb')),
        ]),
        ('Reasoning', 'math', [
            ('Arithmetic', recipe(tasks='arith')), ('Read expressions', recipe(tasks='arith-image')),
            ('Follow a chain', recipe(tasks='chain')), ('Balance a ledger', recipe(tasks='ledger')),
        ]),
        ('Extend RoboRSI', 'box', [
            ('Custom plugins', tree + 'examples/custom_plugin'), ('Evaluator blocks', tree + 'benchmarks'),
            ('Recipes', tree + 'recipes'), ('Write a task', blob + 'docs/user-guide/writing-a-task.md'),
            ('Agent interfaces', blob + 'docs/user-guide/agent-interface-injection.md'),
        ]),
    ]
    anchors = {'Simulation': 'data', 'Agent tasks': 'agent-tasks', 'Demonstrations': 'demonstrations',
               'Robot recordings': 'recordings', 'Evaluation': 'evaluation'}
    short_names = {'Embodied First Exam': 'EFE', 'Custom plugins': 'Plugins',
                   'Evaluator blocks': 'Evaluators', 'Read expressions': 'Expressions',
                   'Muse Glimmer 1.5': 'Muse Glimmer', 'RealSense D435': 'RealSense'}
    cards = []
    for name, art, links in groups:
        key = anchors.get(name, name.lower().replace(' ', '-'))
        title = escape(name)
        image = (f'<svg viewBox="0 0 240 155" aria-hidden="true">'
                 f'<use href="assets/scenes.svg?v=41#{art}"/></svg>')
        if home:
            links = [(label, 'coverage.html' + url if url.startswith('#') else url) for label, url in links]
        items = []
        for label, url in links:
            arrow = '↗' if url.startswith('https://') else '→'
            items.append(f'<li><a href="{escape(url)}">{escape(label)} <span aria-hidden="true">{arrow}</span></a></li>')
        directory = '<ul>' + ''.join(items) + '</ul>'
        if not home:
            cards.append(f'<article id="{key}"><h3>{image}{title}</h3>{directory}</article>')
            continue
        picks = (links[1], links[-1]) if name == 'Models' else links[:2]
        samples = ' <span aria-hidden="true">·</span> '.join(
            f'<a href="{escape(url)}">{escape(short_names.get(label, label.split(" · ")[0]))}</a>'
            for label, url in picks
        )
        cards.append(f'''<article>
            <h3 id="category-{key}">{image}{title}</h3>
            <div class="resource-links">
              <span class="resource-examples">{samples}</span>
              <button type="button" class="resource-more" data-open="links-{key}" aria-haspopup="dialog" aria-describedby="category-{key}">
                <span>+{len(links) - len(picks)} more</span><span>View all {len(links)}</span>
              </button>
            </div>
            <dialog class="ol-card resource-modal" id="links-{key}" aria-labelledby="title-{key}">
              <button class="ol-x" aria-label="Close"><svg class="line" aria-hidden="true"><use href="#close"/></svg></button>
              <h3 id="title-{key}">{image}{title}</h3>
              {directory}
              <a class="doc-link" href="coverage.html#tools">Full directory <svg class="line" aria-hidden="true"><use href="#out"/></svg></a>
            </dialog>
          </article>''')
    if not home:
        return '\n        '.join(cards)
    directory = '\n          '.join(cards)
    return f'''      <div id="tools" role="region" aria-labelledby="tools-title">
        <div class="tools-heading">
          <h2 id="tools-title">Ecosystem</h2>
          <a href="coverage.html#tools" class="doc-link" id="show-tools">
            View all {sum(len(links) for _, _, links in groups)} resources <svg class="line" aria-hidden="true"><use href="#next"/></svg>
          </a>
        </div>
        <div id="tool-list">
          {directory}
        </div>
      </div>'''
