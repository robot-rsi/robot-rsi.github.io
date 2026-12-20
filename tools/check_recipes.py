"""Check exported recipes in a RoboRSI checkout without launching training."""

import concurrent.futures
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

import yaml
from efe import EfeTarget

site = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1]).resolve()
node = os.environ.get("NODE", "node")
cases = json.loads(subprocess.check_output([node, site / "tools/recipe_cases.mjs"], cwd=site))
checks = []
envs = set()
episodes = set()


def explain(entry):
    label, file = entry
    with tempfile.NamedTemporaryFile("w", suffix=".yaml", dir=source) as tmp:
        tmp.write(file["yaml"] + "\n")
        tmp.flush()
        proc = subprocess.run(
            [sys.executable, "-m", "ruainfra", "run", "--config", tmp.name, "--explain"],
            cwd=source,
            capture_output=True,
            text=True,
        )
        if proc.returncode:
            raise RuntimeError(f"{label} {file['name']}\n{proc.stderr or proc.stdout}")


for case in cases:
    commands = [*case["setup"], case["command"], case["check"], case["run"]]
    subprocess.run(["bash", "-n"], input="\n".join(commands), text=True, check=True)
    for file in case["files"]:
        checks.append((case["label"], file))
        config = yaml.safe_load(file["yaml"])
        assert (source / config["file"]).is_file()
        assert file["yaml"] in case["command"]
        if "task_def" in config.get("inputs", {}):
            policy = config["test_evaluator"]["rollout"]["loops"][-1]
            assert config["inputs"]["target"]["private"]["starts"] == "starts"
            assert policy["evaluator"]["dataset"]["answer"] == "task"
            assert policy["test_evaluator"]["dataset"]["answer"] == "success"
            assert not {"task_def", "starts"}.intersection(policy["read_inputs"])
        base = yaml.safe_load((source / config["file"]).read_text())
        for entry in base.get("inputs", {}).values():
            if not isinstance(entry, dict) or not entry.get("episodes"):
                continue
            name = entry["episodes"]["val"]
            if name not in episodes:
                with tempfile.TemporaryDirectory() as folder:
                    EfeTarget.empty(Path(folder), episodes=entry["episodes"])
                    assert EfeTarget(Path(folder)).check() is None
                episodes.add(name)
        for entry in config.get("inputs", {}).values():
            if not isinstance(entry, dict) or not entry.get("envs"):
                continue
            envs.update(entry["envs"])
            with tempfile.TemporaryDirectory() as folder:
                options = {k: v for k, v in entry.items() if k not in {"private", "artifact_type"}}
                EfeTarget.empty(Path(folder), **options)
                error = EfeTarget(Path(folder)).check()
                if error:
                    raise ValueError(error)
assert envs == {t["id"] for t in json.loads((site / "data/environments.json").read_text())}
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    list(pool.map(explain, checks))
print(
    f"{len(cases)} recipes, {len(checks)} CLI checks, {len(envs)} EFE environments, {len(episodes)} episode sets passed"
)
