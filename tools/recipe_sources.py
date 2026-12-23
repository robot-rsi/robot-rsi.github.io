"""Snapshot fully resolved run documents with paths relative to the checkout root."""

import json
from pathlib import Path
from tempfile import NamedTemporaryFile


def linked(source, path):
    from ruainfra.internal.config.config_file import raw

    with NamedTemporaryFile("w", suffix=".yaml", dir=source) as wrapper:
        wrapper.write(json.dumps({"file": path}))
        wrapper.flush()
        return raw(Path(wrapper.name))


def snapshot(source, path):
    doc = linked(source, path)
    run = doc["run"]
    return {"file": path, **doc, "results": run.get("results_root", "runs"),
            "backend": run.get("backend", "harbor"), "server": run.get("model")}


def preserve_integers(value):
    # YAML seeds may be 128 bits. Preserve decimal digits across JavaScript.
    if isinstance(value, dict):
        return {k: preserve_integers(v) for k, v in value.items()}
    if isinstance(value, list):
        return [preserve_integers(v) for v in value]
    if isinstance(value, int) and abs(value) >= 2**53:
        return {"__yaml_integer": str(value)}
    return value


def render(name, data):
    return (f"export const {name} = {{\n" +
            "".join(f'  "{key}": {json.dumps(preserve_integers(value), separators=(",", ":"))},\n'
                    for key, value in sorted(data.items())) + "};\n")


if __name__ == "__main__":
    import sys
    import yaml

    source = Path.cwd()
    out = Path(__file__).resolve().parents[1] / "assets"
    mode = sys.argv[1]
    if mode == "base":
        catalog = out / "catalog.js"
        header, body = catalog.read_text().split("export const runs = ")
        files = json.loads(body.strip().removesuffix(";").replace(",\n}", "\n}"))
        values = {key: snapshot(source, row["file"]) for key, row in files.items()}
        catalog.write_text(header + render("runs", values))
    elif mode == "collections":
        paths = ["examples/own_harness_rsi/run.yaml"]
        for group in ["efe", "robowild", "openrua", "embodiedbench", "embodiverse", "ale"]:
            paths.extend([f"recipes/experimental/{group}_baselines/rl.yaml",
                          f"benchmarks/{group}/blocks/evaluator/{group}.yaml"])
        for method in ["meta_harness", "gepa", "grpo", "torchtitan_rl"]:
            paths.append(f"ruainfra:improver/presets/{method}.yaml")
        (out / "collection-sources.js").write_text(render("templates", {k: linked(source, k) for k in paths}))
    elif mode == "neso":
        from roborsi.config_file import raw
        config = "tasks/efe/configs/run/neso/stage5_rl_run4.yaml"
        with NamedTemporaryFile("w", suffix=".yaml", dir=source) as wrapper:
            wrapper.write(yaml.safe_dump({"base": [config]}))
            wrapper.flush()
            doc = raw(Path(wrapper.name))
        doc["runtime"].update(results_root="runs/neso/results", registry="runs/neso/registry")
        doc["loops"]["model"]["improved_artifact"]["start_version"]["base"] = "molinx-ai/Neso-4B"
        (out / "neso-source.js").write_text(render("nesoConfig", doc))
