"""Combine the released task settings and the two larger source catalogs."""
from collections import Counter
import tomllib


def check_port(root, path, source, target):
    """Check the actual frozen instance when the Harbor checkouts are available."""
    port = root / 'efe_rl' / path

    def metadata(folder):
        return tomllib.loads((folder / 'task.toml').read_text())['metadata']

    def goal(folder):
        text = (folder / 'instruction.md').read_text()
        return text.partition('## Task')[2].strip().split('\n')[0]

    if source == 'universe':
        if metadata(port)['upstream_case'] != target:
            raise ValueError(f'RoboUniverse case mismatch for {path}')
    else:
        original = root / 'efe' / target
        if (metadata(port)['instance_seed'] != metadata(original)['instance_seed']
                or not goal(port) or goal(port) != goal(original)):
            raise ValueError(f'Check the source setting for {path}')


def merge_library(coverage, index, folders, harbor_root=None):
    """Keep one row per source setting, with EFE-RL ports as alternate definitions."""
    efe = {(path.split('/')[0], task): path for _, task, _, path in index['efe']['rows']}
    cases = {case for ids in folders.values() for case in ids}
    robots = coverage['universe']['robots']
    robot_counts = Counter(robots[folder.split('/')[0]] for folder, ids in folders.items() for _ in ids)
    if (len(cases) != sum(robot_counts.values()) or
            robot_counts != {name: n for name, _, n in coverage['universe']['rows']}):
        raise ValueError('RoboUniverse archive count mismatch')
    aliases, additions = {}, Counter()
    for env, scene, _, path in index['efe_rl']['rows']:
        # The release reader removes packaging suffixes (mj4, tv2) but preserves
        # house, scene and frozen start IDs, including shelf-place s1 and s2.
        suite = path.split('/')[0]
        task = f'{suite}-{scene}'
        if suite == 'robouniverse':
            if scene not in cases:
                raise ValueError(f'No upstream case for {path}')
            source, task, target = 'universe', scene, scene
        elif (suite, task) in efe:
            source, target = 'efe', efe[suite, task]
        else:
            additions[env] += 1
            continue
        if harbor_root:
            check_port(harbor_root, path, source, target)
        aliases[path] = [source, task]

    if len(set(map(tuple, aliases.values()))) != len(aliases):
        raise ValueError('More than one release port refers to the same setting')
    def rows(counts):
        return [[name, counts[name]] for name in sorted(counts, key=str.casefold)]

    library = {}
    for key, group in coverage['collections'].items():
        if key == 'efe_rl':
            continue
        counts = Counter(row[0] for row in index[key]['rows'])
        library[key] = dict(name=group['name'], unit=group['unit'], rows=rows(counts))
    library['efe_rl-extra'] = dict(name='EFE-RL additions', unit='suites', rows=rows(additions))
    library['universe'] = dict(name=coverage['universe']['name'], unit='robots', rows=rows(robot_counts))

    def size(key):
        return sum(n for _, n in library[key]['rows'])

    ordered = {key: library[key] for key in sorted(library, key=size, reverse=True)}
    return ordered, aliases
