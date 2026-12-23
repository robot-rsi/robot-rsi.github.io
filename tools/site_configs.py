"""Collect runnable configurations separately from archived editable templates."""
import argparse
import json
import subprocess
import sys
from pathlib import Path


def site_configs(item):
    files = [file for file in item['configs'] if not Path(file).name.startswith('profile.')]
    if item['name'] == 'qa':
        return [f for f in files if Path(f).stem in {'arith', 'arith-image', 'chain', 'ledger'}]
    return files


def run_configs(repo):
    """The CLI also lists tutorials and hardware profiles. Neither describes a run here."""
    items = json.loads(subprocess.check_output(
        [sys.executable, '-m', 'ruainfra', 'list', 'tasks', '--json'], cwd=repo))
    groups = {}
    for item in items:
        if item['kind'] not in {'benchmark', 'recipe', 'experimental recipe'}:
            continue
        folder = repo / item['path']
        files = site_configs(item)
        if not files:
            continue
        if not all((folder / f).is_file() for f in [*files, 'README.md']):
            raise FileNotFoundError(folder)
        if len(files) != len(set(files)) or item['path'] in groups:
            raise ValueError(f"Duplicate configuration in {item['path']}")
        groups[item['path']] = files
    return groups


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('repo', type=Path)
    repo = parser.parse_args().repo.resolve()
    if subprocess.check_output(['git', 'status', '--porcelain', 'recipes', 'benchmarks', 'ruainfra', 'main.py'], cwd=repo):
        parser.error('Use a clean source snapshot')
    path = Path(__file__).resolve().parents[1] / 'data/coverage.json'
    data = json.loads(path.read_text())
    data['configRevision'] = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True, cwd=repo).strip()
    data['configs'] = run_configs(repo)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    print(sum(map(len, data['configs'].values())), 'run configs')
