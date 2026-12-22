"""Count the Harbor task catalog, default splits and EFE reporting scopes separately.

Run with RoboRSI's Python environment. Only metadata and task definitions are
downloaded. Keep per-task split membership outside the public site.
"""
import argparse
import csv
import json
import os
import re
import runpy
import subprocess
import sys
import tempfile
import tomllib
import urllib.request
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path
from types import SimpleNamespace

import yaml
from sync_environments import control_tasks

SITE = Path(__file__).resolve().parents[1]
SPLITS = ('train', 'val', 'test')
EFE = 'mll-lab-nu/embodied-first-exam'
MODES = ('standard', 'privileged', 'realtime')
SOURCES = {
    'efe': ('Embodied First Exam', 'suites'),
    'robowild': ('RoboWild', 'scenes'),
    'embodiedbench': ('EmbodiedBench · Navigation', 'scenes'),
    'embodiverse': ('EmbodiVerse L1', 'embodiments'),
    'ale': ('ALE Robotics', 'platforms'),
    'openrua': ('OpenRUA · LIBERO', 'suites'),
}


def check(valid, message):
    if not valid:
        raise ValueError(message)


def git(folder, *args):
    return subprocess.check_output(['git', '-C', folder, *args], text=True,
                                   env=dict(os.environ, GIT_LFS_SKIP_SMUDGE='1')).strip()


def checkout(cache, repo, rev, *patterns):
    """Materialize only the files needed for the upstream inventory."""
    root = cache / (repo.split('/')[-1] + '-' + rev[:12])
    if not root.exists():
        root.mkdir(parents=True)
        git(root, 'init', '-q')
        git(root, 'remote', 'add', 'origin', f'https://github.com/{repo}.git')
        git(root, 'config', 'remote.origin.promisor', 'true')
        git(root, 'config', 'remote.origin.partialclonefilter', 'blob:none')
        git(root, 'fetch', '-q', '--depth=1', '--filter=blob:none', 'origin', rev)
        git(root, 'sparse-checkout', 'set', '--no-cone', *patterns)
        git(root, 'checkout', '-q', '--detach', 'FETCH_HEAD')
    check(git(root, 'rev-parse', 'HEAD') == rev and not git(root, 'status', '--porcelain'),
          f'Unexpected revision or edits in {root}')
    return root


def pin(folder, key):
    return re.search(rf'^{key}=([0-9a-f]{{40}})$', (folder / 'verify.sh').read_text(), re.M)[1]


def split_paths(folder):
    # Read the same samples as a real run, including Harbor's duplicate checks.
    from ruainfra.evaluator.harbor_tasks import TaskSplits

    ctx = SimpleNamespace(inputs={'splits': SimpleNamespace(dir=folder / 'splits')})
    samples = TaskSplits().samples(ctx)
    return {sample.question: split for split in SPLITS for sample in samples[split]}


@dataclass(frozen=True)
class Task:
    environment: str
    scene: str
    setting: str
    paths: tuple[str, ...]
    simulator: str = ''
    domain: str = ''
    public_path: str = ''
    public_label: str = ''


def efe_tasks(root):
    labels = {slug: name for name, slug in re.findall(
        r'\[([^\]]+)\]\(([^/]+)/README.md\)', (root / 'tasks/README.md').read_text())}
    for p in sorted((root / 'tasks').glob('*/*/task.toml')):
        suite, slug = p.parent.parts[-2:]
        scene, mode = slug.rsplit('-', 1)
        doc = tomllib.loads(p.read_text())
        check(doc['verifier'].get('environment_mode') == 'separate', f'Shared verifier in {p}')
        check(doc['task']['name'].split('/')[-1] == slug and mode in MODES, str(p))
        yield Task(labels[suite], scene, mode, (f'{suite}/{slug}',), doc['metadata']['simulator'])


def inventory(bench, cache, main):
    # Use the exact converter pins and validation code in the training checkout.
    def converter(name):
        return runpy.run_path(str(bench / name / 'convert.py'))

    efe_pin = pin(bench / 'efe', 'EFE_COMMIT')
    def read_efe(rev):
        return list(efe_tasks(checkout(cache, EFE, rev, '/tasks/README.md', '/tasks/*/*/task.toml')))

    efe = read_efe(efe_pin)
    check(efe == read_efe(main), 'EFE main and the RoboRSI pin differ. Review before combining inventories.')
    yield 'efe', efe, f'https://github.com/{EFE}/tree/{main}/tasks'

    rw = converter('robowild')
    repo = 'xlang-ai/RoboWild'
    folder = 'source/robowild/robowild/tasks/robowild'
    root = checkout(cache, repo, rw['SOURCE'], '/cross_embodiment_tasks.csv', f'/{folder}/*/config.yaml')
    pairs = rw['catalog'](root)
    rw['split_keys'](pairs)
    tasks = []
    profiles = {}
    for key, (_, info) in sorted(pairs.items()):
        setup, robot = info['task_id'], info['options']['robot_type']
        file = f'{folder}/{setup}/config.yaml'
        if file not in profiles:
            node = yaml.compose((root / file).read_text())
            for name in ('robots', 'profiles'):
                node = next(value for field, value in node.value if field.value == name)
            profiles[file] = {field.value: field.start_mark.line + 1 for field, _ in node.value}
        anchor = profiles[file][robot]
        tasks.append(Task(key.split('/')[0], setup, robot, (key,), public_path=f'{file}#L{anchor}'))
    yield 'robowild', tasks, f"https://github.com/{repo}/tree/{rw['SOURCE']}"

    eb = converter('embodiedbench')
    repo = 'EmbodiedBench/EmbodiedBench'
    root = checkout(cache, repo, eb['EMBODIEDBENCH'], f"/{eb['DATASETS']}/*.json")
    episodes = eb['read_split'](root, bench / 'embodiedbench/splits/splits.toml')
    lines = {}
    for subset in eb['SUBSETS']:
        source = (root / eb['DATASETS'] / f'{subset}.json').read_text().splitlines()
        lines[subset] = {json.loads(line.split(':', 1)[1].strip().rstrip(',')): i
                         for i, line in enumerate(source, 1) if line.strip().startswith('"scene":')}
    tasks = [Task(ep['scene'], ep['scene'], ep['subset'], (ep['name'],),
                  public_path=f"{ep['subset']}.json#L{lines[ep['subset']][ep['scene']]}")
             for group in episodes.values() for ep in group]
    expected = {(row['scene'], subset) for subset in eb['SUBSETS'] for row in eb['dataset'](root, subset)}
    check({(t.scene, t.setting) for t in tasks} == expected, 'EB-Navigation coverage changed')
    yield 'embodiedbench', tasks, f"https://github.com/{repo}/tree/{eb['EMBODIEDBENCH']}/{eb['DATASETS']}"

    ev = converter('embodiverse')
    url = re.search(r'https://huggingface.co/[^)\s]+/manifest.json',
                    (bench / 'embodiverse/README.md').read_text())[0]
    path = cache / (ev['DIGEST'] + '.json')
    if not path.exists():
        with urllib.request.urlopen(url.replace('/blob/', '/resolve/'), timeout=45) as response:
            path.write_bytes(response.read())
    rows = ev['catalog'](path)  # verifies the release digest, assignments and domains
    anchors = {line.split('"')[1]: i for i, line in enumerate(path.read_text().splitlines(), 1)
               if line.strip().endswith('": {')}
    tasks = [Task(row['embodiment'] + ' · ' + row['robot'], tid, row['condition'], (tid,), domain=row['domain'],
                  public_path=f'#L{anchors[tid]}', public_label=row['title'])
             for tid, row in sorted(rows.items())]
    yield 'embodiverse', tasks, url

    rev = pin(bench / 'ale', 'PIN')
    repo = 'ALE-Robotics/ale-robotics'
    root = checkout(cache, repo, rev, '/tasks/*/*/task.toml')
    tasks = []
    for p in sorted((root / 'tasks').glob('*/*/task.toml')):
        platform, task = p.parent.parts[-2:]
        check(tomllib.loads(p.read_text())['metadata']['platform'] == platform, str(p))
        tasks.append(Task(platform, task, 'native', (f'{platform}/{task}',)))
    yield 'ale', tasks, f'https://github.com/{repo}/tree/{rev}/tasks'

    orua = converter('openrua')
    root = checkout(cache, 'uynitsuj/LIBERO-PRO', orua['LIBERO_PRO'], '/libero/libero/benchmark/libero_suite_task_map.py')
    mapping = orua['task_map'](root)
    groups = defaultdict(list)
    for path in split_paths(bench / 'openrua'):
        suite, task, init = orua['NAME'].fullmatch(path).groups()
        check(int(init) < orua['INITS'], f'Invalid init in {path}')
        groups[suite, mapping[suite][int(task)]].append(path)
    check(groups.keys() == {(s, name) for s in orua['SUITES'] for name in mapping[s]}, 'LIBERO goal mismatch')
    files = set(git(root, 'ls-tree', '-r', '--name-only', 'HEAD', 'libero/libero/bddl_files').splitlines())
    tasks = []
    for (suite, task), paths in groups.items():
        file = f'libero/libero/bddl_files/{suite}/{task}.bddl'
        check(file in files, f'Missing LIBERO task {task}')
        tasks.append(Task(suite, task, 'ROS 2', tuple(paths),
                          public_path=f"https://github.com/uynitsuj/LIBERO-PRO/blob/{orua['LIBERO_PRO']}/{file}"))
    yield 'openrua', tasks, f"https://github.com/terminalworld/OpenRUA/tree/{orua['OPENRUA']}"


def breakdown(tasks, field='environment', modes=()):
    groups = defaultdict(list)
    for t in tasks:
        groups[getattr(t, field)].append(t)
    rows = []
    for name, group in sorted(groups.items(), key=lambda p: p[0].casefold()):
        counts = Counter(t.setting for t in group)
        # Group names can be shared across suites, e.g. a simulator running two suites.
        bases = len({(t.environment, t.scene) for t in group})
        rows.append([name, bases, *(counts[m] for m in modes), len(group)])
    return rows


def check_recipes(repo, key):
    """Follow run-config inheritance with the training CLI, without starting any trials."""
    for mode in ('eval', 'rl'):
        config = repo / 'recipes/experimental' / (key + '_baselines') / (mode + '.yaml')
        resolved = subprocess.check_output([sys.executable, 'main.py', str(config.relative_to(repo)), '--explain'],
                                           cwd=repo, text=True)
        run = yaml.safe_load(resolved)
        path = (config.parent / run['inputs']['splits']['path']).resolve()
        check(path == repo / 'benchmarks' / key / 'splits', f'Wrong split for {config}')
        for kind in ('evaluator', 'test_evaluator'):
            ev = run[kind]
            check(ev['class_name'] == 'harbor-tasks' and ev['dataset'] == 'task-splits', f'Review {config}')


def efe_reference(cache, main, tasks, paths):
    """Follow EFE's readme_quick_start and core_set in scripts/task_conventions.py."""
    root = checkout(cache, EFE, main, '/tasks/README.md', '/tasks/*/*/task.toml')
    core = {row['task'] for row in tomllib.loads(git(root, 'show', 'HEAD:docs/core_set.toml'))['task']}
    paper = [t for t in tasks if not t.paths[0].startswith('humanclaw/')]
    leaderboard = [t for t in tasks if t.scene in core]
    check({t.scene for t in leaderboard} == core, 'Missing core tasks')
    check(not core.intersection(t.scene for t in tasks if t.paths[0] in paths), 'EFE core overlap')
    # A changed reporting convention must not silently change the paper figures.
    published = git(root, 'show', 'HEAD:README.md')
    n = len({t.scene for t in paper})
    suites = len({t.environment for t in paper})
    check(f'{n:,} robot tasks in {suites} suites' in published, 'Review EFE paper scope')
    return dict(paper=breakdown(paper, modes=MODES), core=breakdown(leaderboard, modes=MODES),
                github=breakdown(tasks, modes=MODES), simulators=breakdown(tasks, 'simulator', MODES))


def catalog_rows(key, tasks, paths, audit):
    """Count scene/goal variants. EFE access modes and repeated starts share an entry."""
    variants = defaultdict(list)
    for t in tasks:
        variant = '' if key == 'efe' else t.setting
        variants[t.environment, t.scene, variant].append(t)
    bases, included, totals = defaultdict(set), Counter(), Counter()
    for (env, scene, variant), group in variants.items():
        entries = [path for t in group for path in t.paths]
        owners = {paths[p] for p in entries if p in paths}
        check(len(owners) <= 1, f'{key} variant appears in different splits: {scene}')
        bases[env].add(scene)
        included[env] += bool(owners)
        totals[env] += 1
        audit.append((key, env, scene, variant, ' | '.join(t.setting for t in group) if key == 'efe' else '',
                      next(iter(owners), ''), len(entries), ' | '.join(entries)))
    return [[env, len(bases[env]), included[env], totals[env]] for env in sorted(bases, key=str.casefold)]


def evaluation_manifest(paths):
    """A standalone evaluation input. Never assign the public exam to train."""
    return ('# EFE evaluation only. Includes the leaderboard core.\n[val]\ndirs = [\n' +
            ''.join('  ' + json.dumps(p) + ',\n' for p in sorted(paths)) + ']\n')


def efe_representatives(tasks):
    """One directory per task. Only use realtime where there is no standard version."""
    choices = defaultdict(dict)
    for task in tasks:
        choices[task.environment, task.scene][task.setting] = task.paths[0]
    selected = []
    for identity, modes in choices.items():
        check('standard' in modes or set(modes) == {'realtime'}, f'Review EFE modes for {identity}')
        selected.append(modes.get('standard') or modes['realtime'])
    return selected


def public_index(key, tasks, info):
    """Index public definitions in name order, independent of private split membership."""
    rows = []
    base = info['url']
    if key in {'robowild', 'embodiedbench'}:
        base = base.replace('/tree/', '/blob/')
    if key == 'openrua':
        base = ''
    elif key != 'embodiverse':
        base += '/'
    if key == 'efe':
        selected = set(efe_representatives(tasks))
        tasks = [t for t in tasks if t.paths[0] in selected]
    for task in tasks:
        details = task.public_label or task.simulator or task.setting
        rows.append([task.environment, task.scene, details, task.public_path or task.paths[0]])
    check(Counter(r[0] for r in rows) == {row[0]: row[3] for row in info['catalog']}, f'Index mismatch for {key}')
    check(len({r[3] for r in rows}) == len(rows), f'Duplicate source link in {key}')
    return dict(base=base, rows=sorted(rows))


def run_configs(repo):
    """Use only CLI-listed benchmark and experimental run files, excluding the tutorial examples."""
    items = json.loads(subprocess.check_output(
        [sys.executable, '-m', 'ruainfra', 'list', 'tasks', '--json'], cwd=repo))
    groups = {}
    for item in items:
        if item['kind'] not in {'benchmark', 'experimental recipe'} or not item['configs']:
            continue
        folder = repo / item['path']
        files = item['configs']
        check((folder / 'README.md').is_file() and all((folder / f).is_file() for f in files), item['path'])
        check(len(files) == len(set(files)), item['path'])
        groups[item['path']] = files
    return groups


def check_harbor(root, key, tasks, split_folder):
    """Check real generated directories using the runtime readers. No container or agent runs."""
    from harbor.models.task.task import Task as HarborTask
    from ruainfra.evaluator.harbor_tasks import HarborTasks, TaskSplits, grader_of

    expected = {p for t in tasks for p in t.paths}
    ev = HarborTasks(root=str((root / key).resolve()))
    with tempfile.TemporaryDirectory() as d:
        if key == 'efe':
            split_folder = Path(d)
            (split_folder / 'splits.toml').write_text(evaluation_manifest(expected))
        ctx = SimpleNamespace(inputs={'splits': SimpleNamespace(dir=split_folder)})
        splits = TaskSplits().samples(ctx)
    samples = [s for group in splits.values() for s in group]
    check({s.question for s in samples} == expected, f'Harbor selection mismatch for {key}')
    names = set()
    for sample in samples:
        path = ev.task_dir(sample)
        check(grader_of(path) == 'task' and HarborTask.is_valid_dir(path), f'Invalid Harbor task {path}')
        item = HarborTask(path)
        slug = sample.id.lower()
        if key == 'robowild':
            slug = slug.replace('_', '-')  # convert.files maps franka_mobile to franka-mobile
        check(item.instruction.strip() and item.name.rsplit('/', 1)[-1].lower() == slug,
              f'Task identity mismatch in {path}')
        check(item.name not in names, f'Duplicate Harbor name {item.name}')
        names.add(item.name)
    return len(names)


def summarize(key, tasks, paths, url, audit):
    seen, used, selected, counts = set(), set(), [], Counter()
    for t in tasks:
        identity = (t.environment, t.scene, t.setting)
        check(identity not in seen, f'Duplicate {key} task {identity}')
        seen.add(identity)
        check(not used.intersection(t.paths), f'Duplicate {key} path {t.paths}')
        used.update(t.paths)
        owners = {paths.get(p, '') for p in t.paths}
        check(len(owners) == 1, f'{key} task spans multiple splits {identity}')
        split = owners.pop()
        if split:
            selected.append(t)
            counts[split] += 1
            audit.append((key, *identity, t.simulator or t.domain, split, len(t.paths), ' | '.join(t.paths)))
    check(paths.keys() <= used and (key == 'efe' or paths.keys() == used), f'{key} catalog mismatch')
    name, unit = SOURCES[key]
    modes = MODES if key == 'efe' else ()
    info = dict(name=name, unit=unit, url=url, rows=breakdown(selected, modes=modes),
                splits=[counts[s] for s in SPLITS], directories=len(paths))
    if key == 'robowild':
        robots = Counter(t.scene for t in tasks)
        info['shared'] = sum(size > 1 for size in robots.values())
    if key == 'embodiverse':
        info['domains'] = breakdown(tasks, 'domain')
    return info


def native_inventory(bench, audit, efe):
    """Attach direct control and perturbations to the matching tasks in the catalog."""
    from efe.benches import ACTIONS, FAMILIES

    defaults = {family + '/' + name for family in ACTIONS for name in FAMILIES[family].envs}
    media = json.loads((SITE / 'data/environments.json').read_text())
    check({row['id'] for row in media} == defaults, 'Refresh VLA tasks for the installed EFE plugin')
    efe['controls'] = control_tasks(efe['rows'], media)
    perturbations = defaultdict(set)
    variants = {(name, '{}') for name in defaults}
    for file in (bench / 'efe/configs/run').rglob('*.yaml'):
        doc = yaml.safe_load(file.read_text())
        for target in (doc.get('inputs') or {}).values():
            if isinstance(target, dict) and target.get('setting'):
                for name in target['envs']:
                    check(name in defaults, f'Unknown VLA target {name}')
                    variants.add((name, json.dumps(target['setting'], sort_keys=True)))
                    if file.name == 'pear_perturb.yaml':
                        perturbations[name].update(target['setting'])
    efe['perturbations'] = {name: sorted(keys) for name, keys in perturbations.items()}
    for name, setting in sorted(variants):
        audit.append(('VLA', name, setting, 1))

    def episodes(family):
        suite = FAMILIES[family]
        return [row['env_args'] for path in suite.episode_files for row in suite.read(suite.root / path)]

    libero = {(r['suite'], r['task_id'], r['trial_id']) for r in episodes('libero')}
    spatial = [r['metadata']['robot'] for r in episodes('neso_libero')]
    neso = {(r['init_kwargs']['suite'], r['init_kwargs']['task'], r['reset_kwargs']['init_state']) for r in spatial}
    for owner, starts in [('PEAR', libero), ('Neso', neso)]:
        for (suite, name), count in sorted(Counter((s, t) for s, t, _ in starts).items()):
            audit.append((owner, suite, name, count))
    dojo = {(r['task_name'], r['layout_set'], r['layout_id'], r['config_name']) for r in episodes('robodojo')}
    for task, group, layout, robot in sorted(dojo):
        audit.append(('PEAR RoboDojo', task, f'{robot} / set {group} / layout {layout}', 1))

    # Resolve file inheritance by whole top-level section, as in the v2 runner.
    configs = bench / 'liberosim/configs'
    def resolve(file):
        doc = yaml.safe_load(file.read_text())
        parent = resolve(file.parent / doc['file']) if 'file' in doc else {}
        return parent | doc
    sets = yaml.safe_load((configs / 'data/sets.yaml').read_text())
    sim = set()
    for pattern in ('sim_build_*.yaml', 'harness_*.yaml'):
        for file in (configs / 'run').glob(pattern):
            run = resolve(file)
            inputs = run['inputs']
            if 'tasks' in inputs:
                root = Path(inputs['tasks']['path'])
                blocks = [v for v in sets.values() if Path(v['out']).parent == root]
                loop = run['evaluator']['loop']
            else:
                root = Path(inputs['setting']['path']).parent
                blocks = [v for v in sets.values() if Path(v['out']) == root]
                loop = run['loop']
            check(blocks, f'Unmapped simulation path {root}')
            access = 'S2' if 'target' in loop['read_inputs'] else 'S1'
            for block in blocks:
                data = block['data']
                setting = (data['variant'], 'empty' if data.get('empty_scene') else 'provided',
                           data.get('eval_mode', 'replay'), data.get('recording_source', 'probe'), access)
                sim.add((data['scene'], ' / '.join(setting)))
    for scene, variant in sorted(sim):
        audit.append(('LIBERO Sim', scene, variant, 1))
    return dict(vla=len(defaults), variants=len(variants), libero=len({(s, t) for s, t, _ in libero}),
                pearStarts=len(libero), spatial=len({(s, t) for s, t, _ in neso}), nesoStarts=len(neso),
                dojo=dict(Counter(r[0] for r in sorted(dojo))), sim=dict(Counter(r[0] for r in sorted(sim))))


def write_csv(path, header, rows):
    with path.open('w', newline='', encoding='utf-8') as file:
        writer = csv.writer(file, lineterminator='\n')
        writer.writerow(header)
        writer.writerows(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('repo', type=Path)
    parser.add_argument('--cache', type=Path, default=Path.home() / '.cache/roborsi-site')
    parser.add_argument('--efe-revision', help='Use this EFE commit for a reproducible build (default main)')
    parser.add_argument('--audit-dir', type=Path, help='Optional local task-level CSV, outside the website')
    parser.add_argument('--harbor-root', type=Path,
                        help='Parse converted Harbor folders under DIR/{efe,robowild,embodiedbench,embodiverse,ale,openrua}')
    args = parser.parse_args()
    repo = args.repo.resolve()
    bench = repo / 'benchmarks'
    check(not git(repo, 'status', '--porcelain', 'benchmarks', 'recipes', 'ruainfra', 'main.py'),
          'Use a clean source snapshot for the audit')
    check({p.parents[1].name for p in bench.glob('*/splits/splits.toml')} == SOURCES.keys(),
          'Review the list of Harbor sources')
    sys.path[:0] = [str(repo), str(bench / 'efe')]
    latest = args.efe_revision or git(repo, 'ls-remote', f'https://github.com/{EFE}.git', 'refs/heads/main').split()[0]
    result = dict(revision=git(repo, 'rev-parse', 'HEAD'), date=git(repo, 'show', '-s', '--format=%cs'),
                  efePin=pin(bench / 'efe', 'EFE_COMMIT'), efeMain=latest, collections={})
    audit, catalog, manifests = [], [], {}
    index = {}
    result["configs"] = run_configs(repo)
    for key, tasks, url in inventory(bench, args.cache.expanduser(), latest):
        check_recipes(repo, key)
        paths = split_paths(bench / key)
        info = summarize(key, tasks, paths, url, audit)
        info['catalog'] = catalog_rows(key, tasks, paths, catalog)
        index[key] = public_index(key, tasks, info)
        info['catalogDirs'] = sum(len(t.paths) for t in tasks)
        check(sum(row[2] for row in info['catalog']) == sum(info['splits']), f'{key} default count mismatch')
        if args.harbor_root:
            info['parsed'] = check_harbor(args.harbor_root, key, tasks, bench / key / 'splits')
            check(info['parsed'] == info['catalogDirs'], f'{key} Harbor count mismatch')
        if key == 'efe':
            manifests['efe-evaluation'] = efe_representatives(tasks)
            manifests['efe-all-modes'] = [t.paths[0] for t in tasks]
            check(len(manifests['efe-evaluation']) == sum(r[3] for r in info['catalog']), 'EFE count mismatch')
            result['efeReference'] = efe_reference(args.cache.expanduser(), latest, tasks, paths)
        print(key, len(info['catalog']), info['unit'], sum(r[3] for r in info['catalog']), 'tasks,',
              info['catalogDirs'], 'directories, default splits', info['splits'], flush=True)
        result['collections'][key] = info
    native = []
    result['native'] = native_inventory(bench, native, index['efe'])
    print('Native', result['native'])
    if args.audit_dir:
        path = args.audit_dir.resolve()
        check(not path.is_relative_to(SITE), 'Keep private split membership outside the website')
        path.mkdir(parents=True, exist_ok=True)
        write_csv(path / 'catalog-tasks.csv', ['collection', 'environment', 'base_task', 'setting',
                  'efe_modes', 'default_split', 'directory_count', 'directory_ids'], catalog)
        for name, dirs in manifests.items():
            evaluation = path / name
            evaluation.mkdir(exist_ok=True)
            (evaluation / 'splits.toml').write_text(evaluation_manifest(dirs))
        write_csv(path / 'native-settings.csv', ['interface', 'environment', 'setting', 'entries'], native)
        write_csv(path / 'task-settings.csv', ['collection', 'environment', 'base_task', 'setting',
                  'simulator_or_domain', 'split', 'directory_count', 'directory_ids'], audit)
    payload = json.dumps(result, ensure_ascii=False, indent=2)
    # Keep numeric rows together so changes to a suite are visible in the diff.
    payload = re.sub(r'\[\s*("[^"\n]+"(?:,\s*\d+)+)\s*\]',
                     lambda match: '[' + re.sub(r',\s+', ', ', match[1]) + ']', payload)
    check(json.loads(payload) == result, 'Unexpected JSON rendering change')
    (SITE / 'data/task-index.json').write_text(json.dumps(index, ensure_ascii=False, separators=(',', ':')) + '\n')
    (SITE / 'data/coverage.json').write_text(payload + '\n')
    ref = result['efeReference']
    def bases(rows):
        return Counter({r[0]: r[1] for r in rows})
    paper, core, selected = map(bases, (ref['paper'], ref['core'], result['collections']['efe']['rows']))
    write_csv(SITE / 'data/efe-reference.csv',
              ['suite', 'paper_tasks', 'core_tasks', 'github_tasks', *MODES, 'mode_directories', 'roborsi_default_tasks'],
              [(row[0], paper[row[0]], core[row[0]], *row[1:], selected[row[0]]) for row in ref['github']])
    write_csv(SITE / 'data/catalog-counts.csv',
              ['collection', 'grouping', 'environment', 'base_groups', 'default_tasks', 'catalog_tasks'],
              [(info['name'], info['unit'], *row) for info in result['collections'].values() for row in info['catalog']])
    counts = []
    for info in result['collections'].values():
        for label, bases, *modes, total in info['rows']:
            counts.append([info['name'], info['unit'], label, bases, *(modes or ['', '', '']), total])
    write_csv(SITE / 'data/environment-counts.csv',
              ['collection', 'grouping', 'environment', 'base_tasks', *MODES, 'task_settings'], counts)


if __name__ == '__main__':
    main()
