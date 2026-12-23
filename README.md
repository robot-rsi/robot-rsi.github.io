# RoboRSI

Run the static site from this directory and open [the preview](http://localhost:8871/).

```sh
python3 -m http.server 8871 --bind 127.0.0.1
```

## Build and run a recipe

In [Get Started Quickly](http://localhost:8871/builder.html), Step 1 provides the checkout and installation commands for the selected recipe. Step 2 combines a training direction, method or framework, compatible data and settings. The builder, guide and framework diagram use the same selection. GitHub links require access to the source repository.

| Direction | Example | Settings |
| --- | --- | --- |
| Model RSI · SFT | [Full SFT](http://localhost:8871/builder.html?track=sft) or [NESO LoRA](http://localhost:8871/builder.html?track=sft&recipe=lora) | Training demos, model and backend |
| Model RSI · RL | [EFE simulators](http://localhost:8871/builder.html?track=rl&data=episodes) or [RoboWild](http://localhost:8871/builder.html?track=rl&data=robowild) | Model and backend |
| Harness RSI | [GEPA on RoboWild](http://localhost:8871/builder.html?track=harness&data=robowild) or [ASPIRE task tables](http://localhost:8871/builder.html?track=harness&data=skills) | Model, base harness and proposer |
| Artifact RSI | [FR3 reconstruction](http://localhost:8871/builder.html?track=artifact&data=table) or [policy improvement](http://localhost:8871/builder.html?track=artifact&data=grasp) | Model and base harness |

- Choose a method or framework first. The builder updates the data sources and settings. Open **Settings** to change the model, backend and counters. GEPA and MetaHarness offer Codex, Claude Code, Terminus 2 and Chat as workers. Chat only supports text. The proposer uses Codex.
- **Load Example** shows four shortcuts for each direction. Click the same shortcut again or use the × beside the example name to restore your previous setup. **Customize** keeps the current values for editing. **View More** groups examples by project. **My examples** saves configurations in the current tab.
- Full SFT, LoRA SFT and SFT + VQA start with one optimizer step. **View YAML → One command** prepares a training sample from [NESO-18K](https://huggingface.co/datasets/molinx-ai/Neso-18K) or [Fast-RUA Action](https://huggingface.co/datasets/Haodong082399/Fast-RUA-SFT-Action) for LIBERO, RoboCasa, RoboDojo or RoboTwin. SFT + VQA adds [Fast-RUA VQA](https://huggingface.co/datasets/Haodong082399/Fast-RUA-SFT-VQA). The YAML alone expects these inputs to be present.
- The new SFT recipes use the [0.8 source](https://github.com/williamzhangNU/robo_rsi/tree/98e190a908db0a14286e0820e62c2c2071e59f6c). The export uses the loader’s v2 schema to mount a named demos input. The [Fast-RUA pipeline](http://localhost:8871/coverage.html#configs?q=fastrua) links to the collection, SFT and GRPO sources.
- [SkyRL · Tinker API](http://localhost:8871/builder.html?track=rl&data=episodes&backend=tinker) uses the [Tinker SDK with SkyRL](https://github.com/williamzhangNU/robo_rsi/pull/451) at [c9c1f9469](https://github.com/williamzhangNU/robo_rsi/tree/c9c1f9469d89643bcc33a0ae91bef86476811c25). Use Meta-World GRPO with Qwen3.5-9B. Adding another simulator switches to the multi-suite SkyRL trainer. The API server runs on the GPU host.
- [NESO training](http://localhost:8871/builder.html?track=rl&data=spatial) uses the deployed [LIBERO-Spatial Stage 5 GRPO config](https://github.com/williamzhangNU/robo_rsi/blob/dabc16cc817195c3f3621e81ca7fc66010668799/tasks/efe/configs/run/neso/stage5_rl_run4.yaml). The preset selects Neso-4B and requires a matching SkyRL environment. [NESO evaluation](http://localhost:8871/builder.html?framework=neso) is a separate example. For both these archived training setups, the command starts with `python -m roborsi`.
- Use **Copy checkout commands** in the matching guide. Collection recipes use the six evaluator blocks at [fb76c219e](https://github.com/williamzhangNU/robo_rsi/tree/fb76c219eb46ccb6e55c5e432d597dea68b7d472). Direct EFE episodes and the existing examples use the v2 snapshot at [52b9d9577](https://github.com/williamzhangNU/robo_rsi/tree/52b9d9577b1af0a27e9b276e1b894f1cbe793aec).
- [ENPIRE](http://localhost:8871/builder.html?track=artifact&data=grasp) uses the reconstructed FR3 scene. Check the run guide for the required artifacts.
- All commands run on the machine where you install RoboRSI. The website never starts a training job.
- **View YAML** opens the complete files with copy and download controls. The **One command** tab writes the files and launches the run. **How to run** opens the matching guide with prerequisites, data preparation, downloads, validation and launch commands. Save files at the checkout root. GEPA + GRPO uses two files in order and shares a published harness through the registry.
- [First run](http://localhost:8871/guide.html#quickstart) uses the official local number example. [Reference](http://localhost:8871/guide.html#reference) links to the source, run configs and task library.

## Update the site

Edit the shared layout in `index.html`, the framework diagram in `tools/architecture.html` and `assets/architecture.css`, the selectable workflow in `tools/workflow.html`, and the guide in `tools/guide.html`. Use `python3 tools/build_pages.py` to refresh the homepage and standalone pages. The static site has no runtime package dependencies. After changing the diagram, export the light-theme `.architecture` figure at a 1440px viewport and 3× resolution. Save the [overview](http://localhost:8871/framework.html) as `assets/roborsi-framework-overview.png` and the [full diagram](http://localhost:8871/framework.html?diagram=full) as `assets/roborsi-framework.png`.

- `tools/task_map.py` draws the home page map from the merged totals. A square represents about ten tasks. Each link shows the exact count. The three metrics link to [all tasks](http://localhost:8871/coverage.html#tasks), [collections](http://localhost:8871/coverage.html#collections) and [run configs](http://localhost:8871/coverage.html#configs).
- Edit the [task library](http://localhost:8871/coverage.html) in `tools/coverage.html` and its [Ecosystem](http://localhost:8871/coverage.html#tools) directory in `tools/support.py`. The [homepage](http://localhost:8871/#tools) shows all categories in a grid. Each card links to two examples and shows how many more resources are available. On narrow cards, **View all** shows the category total. Select a card to see its resources or use **View all** to open the complete directory. `assets/coverage.js` handles routes and collection counts. `assets/directory.js` filters the shared index, sends VLA selections to the recipe builder and prepares run commands. `assets/config-names.js` maps source files to display names. Add a name when introducing a new config.
- `experience.html` redirects existing bookmarks, including suite filters, to the task library. The builder and guide select the matching revision for each recipe. The library tracks the separately audited checkout in `data/coverage.json`. Source links and checkout commands retain their pinned revisions.
- `tools/sync_catalog.py` reads the source CLI catalog and snapshots editable v2 run sections into `assets/catalog.js`. It also refreshes `data/configs.json` and `data/splits.json`. Review generated data before publishing. A v2 `file` override replaces each named section as a whole.
- `assets/examples.js` builds the example picker from validated selections. `assets/blocks.js` maps training directions, compatible inputs, recipes and settings. `assets/presets.js` binds Harbor collections and Fast-RUA to the corresponding source files. `assets/recipes.js` defines the editable examples and direct tasks. `assets/compiler.js` binds inputs and emits YAML and commands. `assets/state.js` carries the same selection through the builder, workflow and guide.
- `assets/run.js` describes prerequisites. `assets/guide.js` renders first-run, selected-run and reference views. Recheck data generation, image tags and model-server flags when changing the upstream revision.
- `assets/logos.js` maps datasets, methods and tools to [local original artwork](assets/logos/README.md). Reuse the same mark across the builder, examples, task library, framework and run guide. Generic methods use the blue and orange diagrams from `methodMark` in `assets/components.js`.
- `assets/efe.css` contains the EFE template. Local styles are in `assets/site.css`, `assets/builder.css`, `assets/coverage.css` and `assets/guide.css`.
- `data/environments.json` maps direct control tasks to local media. To refresh it, run `python tools/sync_environments.py /path/to/EFE/docs/assets` with the source EFE package installed. Keep the JPG and MP4 files in `assets/media/`.

### Count environments and task settings

The homepage, search and [collection counts](http://localhost:8871/coverage.html#collections) share a catalog of 13,043 task settings. It combines 10,807 [RoboUniverse-10K](https://huggingface.co/datasets/Einsia/RoboUniverse-10K) cases, 1,211 EFE tasks, 341 RoboWild tasks, 300 EB-Navigation tasks, 149 additions from EFE-RL, 98 EmbodiVerse L1 tasks, 73 ALE tasks and 64 OpenRUA tasks.

[Default splits](http://localhost:8871/coverage.html#splits) shows the 1,263 entries from the seven [RoboRSI 0.8 manifests](https://github.com/williamzhangNU/robo_rsi/tree/release/0.8/benchmarks). These cover 872 training, 191 validation and 200 test settings. Each frozen directory corresponds to a sample in the release's `TaskSplits` dataset. OpenRUA has 64 frozen starts for 40 goals.

`tools/task_library.py` matches EFE-RL ports to their original definitions. Of the 303 entries, 135 share a suite and setting with EFE and 19 have a case ID in RoboUniverse-10K. Their original rows keep both source links. The default EFE split is a separate set of 84 entries within the full EFE catalog. Archive links in `data/robouniverse.json` point to the original Isaac Sim tasks. Availability in the catalog does not certify training or evaluation on a particular host.

The library uses a single list for every task. Open a row to access definitions, related tasks and configurations. Demonstrations load on demand. A task that supports direct control can be added to a recipe, including across different environments. The bulk action appears when every result is compatible. `tools/sync_environments.py` matches each action interface by EFE suite and normalized task name. The refresh fails on missing, ambiguous or reused targets. Meta-World v3 maps to the MetaWorld+ suite. The 57 direct controls cover 50 Meta-World tasks and seven tasks across six other suites. The four PEAR scene perturbations belong to one LIBERO-MAX task. Neither another interface nor a new trial seed creates a second library entry.

Use a clean checkout of the RoboRSI release with its Python environment and PyYAML. The first run downloads sparse metadata checkouts, the pinned EmbodiVerse manifest and the two RoboUniverse CSV files. Use `--cache DIR` to change the cache and `--efe-revision SHA` to reproduce a particular EFE comparison.

```sh
python tools/sync_coverage.py ../robo_rsi --audit-dir ../roborsi-coverage
python tools/build_pages.py
```

- The script resolves both experimental baseline recipes per collection with `--explain`, verifies their evaluator and split paths, and reads RoboRSI's own `TaskSplits` samples. It compares EFE main and the pinned version by task ID, mode and simulator label. Each frozen task ID counts once in the EFE task column. The mode directory column includes every available mode. The paper excludes HumanCLAW and the core IDs come from EFE's `docs/core_set.toml`. EFE suites and the `metadata.simulator` labels are two views of the same inventory.
- The other keys are RoboWild setup and robot, EB-Navigation scene and subset, EmbodiVerse L1 assignment, ALE platform and task, EFE-RL suite and frozen task, and OpenRUA LIBERO suite, goal and initial state. A split collision or unmatched catalog entry fails the refresh.
- To reproduce the directory checks, add `--harbor-root DIR` with Harbor 0.26.0 installed. Provide the pinned EFE tasks under `DIR/efe`, a symlink from `DIR/efe_rl` to the pinned EFE-RL checkout’s `tasks` folder, and the converter outputs under `DIR/{robowild,embodiedbench,embodiverse,ale,openrua}`. The checker resolves every path with RoboRSI, loads each task in Harbor and checks names, instructions and verifier isolation. Container execution, models, assets and licenses require separate validation.
- `data/task-index.json` holds public task definitions grouped by source. It omits individual split assignments. Search, environment filters and page numbers are shareable in the URL. The run config count uses the benchmark, recipe and experimental recipe files from `python -m ruainfra list tasks --json`. It excludes tutorials and hardware profiles and includes only the reasoning examples selected in `tools/site_configs.py`. Use `python tools/site_configs.py /path/to/clean/robo_rsi` followed by `python3 tools/build_pages.py` to refresh the release configs separately from the task inventory. The `configRevision` field pins the config links and setup commands. Per-project dependencies, hardware and data still require setup.
- `data/coverage.json` contains the snapshot. `data/catalog-counts.csv` reports the merged counts by environment. `data/environment-counts.csv` covers default splits, `data/upstream-counts.csv` compares the two larger source catalogs and `data/efe-reference.csv` gives the EFE scopes. The optional audit directory holds private split assignments, full directory paths and native settings. Keep it outside the site. Native runs, PEAR and Neso starts, and LIBERO Sim variants remain in the audit to avoid double-counting shared tasks. The Harbor totals exclude real-world recordings, SFT, user data and arbitrary perturbations.
- The audit directory also includes two evaluation inputs for `recipes/experimental/efe_baselines/eval.yaml`. Set `inputs.splits.path` to the absolute path of `efe-evaluation` for one directory per ID (standard where available, otherwise realtime) or `efe-all-modes` for every directory. Set `evaluator.root` to the pinned EFE tasks and `test_evaluator=null`. Both manifests use only the validation split and include the leaderboard core. Keep them out of training.

### Validation

Enable a combination in `assets/blocks.js` only after checking its generated YAML with the matching RoboRSI revision. After a site-only change, run `python3 tools/build_pages.py`, `node tools/recipe_cases.mjs > /dev/null` and `node tools/block_cases.mjs > /dev/null` to verify counts, source links and preset selections without launching jobs. The block checks emit distinct YAML files with their target revision for verification with `ruainfra run --config recipe.yaml --explain`. Refresh the builder snapshot below only when updating its source revision.

Use Python 3.11+ with PyYAML, the source package and the benchmark and recipe plugins installed in its virtual environment. Use Node 22.13+ for the JavaScript checks. Set `NODE` if the preferred binary is outside PATH.

```sh
python tools/sync_catalog.py ../robo_rsi
python tools/build_pages.py
python tools/check_recipes.py ../robo_rsi
```

The checks exercise selection round trips, custom paths, Bash syntax, EFE target creation and the RoboRSI CLI. They create temporary YAML files under the training checkout and remove them automatically. The CLI's `--explain` validates configuration without running trials. Training hardware, datasets, model access and images still need independent setup.

## Credits

The template, inner robot-arm mark and task illustrations come from [Embodied First Exam](https://www.embodied-first-exam.ai/). Clips illustrate task goals and carry no RoboRSI performance claims. Local Bricolage Grotesque, Inter and JetBrains Mono files include their SIL Open Font Licenses in `assets/fonts/`.
