"""Refresh the visual task picker from RoboRSI's installed efe package and EFE's local media."""
import json
import re
import shutil
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
SUITES = {
    'mw': ('metaworldplus', 'Meta-World'),
    'lmx': ('libero-max', 'LIBERO-MAX'),
    'casa': ('robocasa', 'RoboCasa'),
    'casa365': ('robocasa365', 'RoboCasa365'),
    'arc': ('roboarc', 'RoboARC'),
    'molmo': ('molmospaces', 'MolmoSpaces'),
    'vlb': ('vlabench', 'VLABench'),
}
FEATURED = {
    'drawer_open': 'Open drawer',
    'pnp_counter_to_sink': 'Place in sink',
    'object_orange_juice_in_basket_illumination_switch': 'Pack juice',
    'turn_on_microwave': 'Start microwave',
    'fiber_bundling_09': 'Bundle fibers',
    'pick_and_place_color': 'Sort by color',
    'texas_holdem': 'Play poker',
    'hedgehog_in_cage_02': 'Free the hedgehog',
}
LABELS = {
    'button_press_topdown': 'Press from above', 'button_press_topdown_wall': 'Press over wall',
    'button_press_wall': 'Press past wall', 'plate_slide_back_side': 'Slide back sideways',
    'hand_insert': 'Insert hand', 'peg_insert_side': 'Insert peg', 'peg_unplug_side': 'Remove peg',
    'pick_place': 'Pick and place', 'pick_place_wall': 'Lift over wall',
    'pick_out_of_hole': 'Lift from hole', 'handle_press_side': 'Side handle press',
    'handle_pull_side': 'Side handle pull', 'plate_slide_back': 'Slide plate back',
    'plate_slide_side': 'Slide sideways', 'reach_wall': 'Reach over wall',
}


def control_tasks(rows, media):
    """Match a direct control to one frozen task by suite and task name, independent of trial seeds."""
    matches = {}
    for _, task, _, path in rows:
        suite = path.split('/')[0]
        name = re.sub(r'-i\d+$', '', task.removeprefix(suite + '-'))
        matches.setdefault((suite, name), []).append(task)
    controls = {}
    for item in media:
        family, name = item['id'].split('/')
        suite, label = SUITES[family]
        key = (suite, name.removesuffix('-v3').replace('_', '-'))
        candidates = matches.get(key, [])
        if len(candidates) != 1 or candidates[0] in controls or label != item['suite']:
            raise ValueError(f"Check the EFE task for {item['id']}: {candidates}")
        controls[candidates[0]] = item['id']
    return controls


def build(assets):
    from efe.benches import ACTIONS, FAMILIES
    entries = []
    for key in ACTIONS:
        directory, suite = SUITES[key]
        for env in FAMILIES[key].envs:
            stem = env.removesuffix('-v3').replace('-', '_')
            for ext in ('.jpg', '.mp4'):
                src = assets / directory / 'demos' / (stem + ext)
                dest = SITE / 'assets' / 'media' / src.name
                if src.is_file():
                    shutil.copyfile(src, dest)
                elif not dest.is_file():
                    raise SystemExit(f'Missing EFE clip or poster for {key}/{env}')
            title = FEATURED.get(stem) or LABELS.get(stem) or stem.replace('_', ' ').capitalize()
            entries.append(dict(id=key + '/' + env, suite=suite, file=stem, name=title))
    priority = {stem: i for i, stem in enumerate(FEATURED)}
    entries.sort(key=lambda e: (priority.get(e['file'], len(priority)), e['name']))
    (SITE / 'data' / 'environments.json').write_text(json.dumps(entries, indent=2) + '\n')
    print(f'Wrote {len(entries)} VLA tasks from {len(ACTIONS)} suites')


if __name__ == '__main__':
    build(Path(sys.argv[1]))
