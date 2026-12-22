# RoboRSI

Run the static site from this directory and open [the preview](http://localhost:8871/).

```sh
python3 -m http.server 8871 --bind 127.0.0.1
```

## Build and run a recipe

The [builder](http://localhost:8871/builder.html) combines a training direction, experience data, recipe and settings. The builder, guide and framework diagram use the same selection. GitHub links require access to the source repository.

| Direction | Example | Settings |
| --- | --- | --- |
| Model RSI · SFT | [Fast-RUA](http://localhost:8871/builder.html?track=sft&data=fast) or [GSM8K solutions](http://localhost:8871/builder.html?track=sft&data=gsm) | Model and backend |
| Model RSI · RL | [EFE simulators](http://localhost:8871/builder.html?track=rl&data=episodes) or [RoboWild](http://localhost:8871/builder.html?track=rl&data=robowild) | Model and backend |
| Harness RSI | [GEPA on RoboWild](http://localhost:8871/builder.html?track=harness&data=robowild) or [ASPIRE task tables](http://localhost:8871/builder.html?track=harness&data=my-tables) | Model, base harness and proposer |
| Artifact RSI | [FR3 reconstruction](http://localhost:8871/builder.html?track=artifact&data=table) or [policy improvement](http://localhost:8871/builder.html?track=artifact&data=grasp) | Model and base harness |

- Click a piece or drag it into the stack. Click a block to edit it. The six Harbor collections share task roots and splits between RL and harness search. ASPIRE needs task tables. The built-in Harness-RSI example uses GEPA.
- Gray options have no verified configuration for the current selection. The builder pairs compatible models and backends. **Load example** includes standalone examples for NESO evaluation, PEAR, ENPIRE and program search.
- [SkyRL · Tinker API](http://localhost:8871/builder.html?track=rl&data=episodes&backend=tinker) uses the [Tinker SDK with SkyRL](https://github.com/williamzhangNU/robo_rsi/pull/451) at [c9c1f9469](https://github.com/williamzhangNU/robo_rsi/tree/c9c1f9469d89643bcc33a0ae91bef86476811c25). Use Meta-World GRPO with Qwen3.5-9B or GSM8K SFT / GRPO with Qwen3-0.6B. Adding another simulator switches to the multi-suite SkyRL trainer. The API server runs on the GPU host.
- [NESO training](http://localhost:8871/builder.html?track=rl&data=spatial) uses the deployed [LIBERO-Spatial Stage 5 GRPO config](https://github.com/williamzhangNU/robo_rsi/blob/dabc16cc817195c3f3621e81ca7fc66010668799/tasks/efe/configs/run/neso/stage5_rl_run4.yaml). Supply the Stage 4 checkpoint and the matching SkyRL environment. [NESO evaluation](http://localhost:8871/builder.html?framework=neso) is a separate example. For both these archived training setups, the command starts with `python -m roborsi`.
- Use **Copy checkout commands** in the matching guide. Collection recipes use the six evaluator blocks at [fb76c219e](https://github.com/williamzhangNU/robo_rsi/tree/fb76c219eb46ccb6e55c5e432d597dea68b7d472). Fast-RUA uses the compatible v1 loader at [78d46f238](https://github.com/williamzhangNU/robo_rsi/tree/78d46f238197bb6057973912406e935551610be4). Direct EFE episodes and the existing examples use the v2 snapshot at [52b9d9577](https://github.com/williamzhangNU/robo_rsi/tree/52b9d9577b1af0a27e9b276e1b894f1cbe793aec).
- For [custom ENPIRE](http://localhost:8871/builder.html?goal=policy&tasks=my-episodes), point Settings to labeled episodes, a practice sim and a compatible private evaluation target. To supply a different task and starting states, enable separate folders. The task and environment must agree on horizon, observations and actions. FR3 regrasp uses its own scorer. An EFE environment ID alone cannot provide those ENPIRE inputs.
- The GSM8K preset trains on reference answers by default. Change **Settings → Input paths → Demonstrations** to supply a compatible folder with `demos.jsonl` or an `rr-demos/2` dataset. Validation and test still use GSM8K. Old custom demonstration links open this preset.
- File and folder names refer to the machine running RoboRSI. Custom paths stay in session storage in the current tab. The site never uploads data or starts jobs. Sample paths require prepared artifacts.
- **View YAML** displays the exact files and a Bash command that creates a unique file for each run. **How to run** opens the matching guide with prerequisites, data preparation, downloads, validation and launch commands. Save files at the checkout root. GEPA + GRPO uses two files in order and shares a published harness through the registry.
- [First run](http://localhost:8871/guide.html#quickstart) uses the official local number example. [Reference](http://localhost:8871/guide.html#reference) links to the source, run configs and task library.

## Update the site

Edit shared layout in `index.html` and guide markup in `tools/guide.html`. Use `python3 tools/build_pages.py` to refresh the homepage and standalone pages. The static site has no runtime package dependencies.

- `tools/task_map.py` draws one square per task on the homepage. The three metrics link to [all tasks](http://localhost:8871/coverage.html#tasks), [collections](http://localhost:8871/coverage.html#collections) and [run configs](http://localhost:8871/coverage.html#configs).
- Edit the [task library](http://localhost:8871/coverage.html) in `tools/coverage.html` and its [tools and data](http://localhost:8871/coverage.html#tools) in `tools/support.py`. `assets/coverage.js` handles routes and collection counts. `assets/directory.js` filters the shared index, sends VLA selections to the recipe builder and prepares run commands. `assets/config-names.js` maps source files to display names. Add a name when introducing a new config.
- `experience.html` redirects existing bookmarks, including suite filters, to the task library. The builder and guide select the matching revision for each recipe. The library tracks the separately audited checkout in `data/coverage.json`. Source links and checkout commands retain their pinned revisions.
- `tools/sync_catalog.py` reads the source CLI catalog and snapshots editable v2 run sections into `assets/catalog.js`. It also refreshes `data/configs.json` and `data/splits.json`. Review generated data before publishing. A v2 `file` override replaces each named section as a whole.
- `assets/blocks.js` maps training directions, compatible inputs, recipes and settings. `assets/presets.js` binds Harbor collections and Fast-RUA to the corresponding source files. `assets/recipes.js` defines the editable examples and direct tasks. `assets/compiler.js` binds inputs and emits YAML and commands. `assets/state.js` carries the same selection through the builder, workflow and guide.
- `assets/run.js` describes prerequisites. `assets/guide.js` renders first-run, selected-run and reference views. Recheck data generation, image tags and model-server flags when changing the upstream revision.
- `assets/logos.js` maps datasets, methods and tools to [local original artwork](assets/logos/README.md). Reuse the same mark across the builder, examples, task library, framework and run guide. Generic methods use the blue and orange diagrams from `methodMark` in `assets/components.js`.
- `assets/efe.css` contains the EFE template. Local styles are in `assets/site.css`, `assets/builder.css`, `assets/coverage.css` and `assets/guide.css`.
- `data/environments.json` maps direct control tasks to local media. To refresh it, run `python tools/sync_environments.py /path/to/EFE/docs/assets` with the source EFE package installed. Keep the JPG and MP4 files in `assets/media/`.

### Count environments and task settings

The [catalog](http://localhost:8871/coverage.html#collections) counts the task definitions that the six Harbor integrations can address. It includes every EFE suite at the pinned revision. [Default splits](http://localhost:8871/coverage.html#splits) shows the subset selected by RoboRSI's training, validation and test manifests. The detailed EFE comparison remains in `data/efe-reference.csv`.

The library uses a single list for every task. Open a row to access definitions, related tasks and configurations. Demonstrations load on demand. A task that supports direct control can be added to a recipe, including across different environments. The bulk action appears when every result is compatible. `tools/sync_environments.py` matches each action interface by EFE suite and normalized task name. The refresh fails on missing, ambiguous or reused targets. Meta-World v3 maps to the MetaWorld+ suite. The 57 direct controls cover 50 Meta-World tasks and seven tasks across six other suites. The four PEAR scene perturbations belong to one LIBERO-MAX task. Neither another interface nor a new trial seed creates a second library entry.

Use a clean current RoboRSI checkout with its Python environment and PyYAML. The first run downloads sparse metadata checkouts and the pinned EmbodiVerse release manifest. Use `--cache DIR` to change the cache and `--efe-revision SHA` to reproduce a particular EFE comparison.

```sh
python tools/sync_coverage.py ../robo_rsi --audit-dir ../roborsi-coverage
python tools/build_pages.py
```

- The script resolves both experimental baseline recipes per collection with `--explain`, verifies their evaluator and split paths, and reads RoboRSI's own `TaskSplits` samples. It compares EFE main and the pinned version by task ID, mode and simulator label. Each frozen task ID counts once in the EFE task column. The mode directory column includes every available mode. The paper excludes HumanCLAW and the core IDs come from EFE's `docs/core_set.toml`. EFE suites and the `metadata.simulator` labels are two views of the same inventory.
- The other keys are RoboWild setup and robot, EB-Navigation scene and subset, EmbodiVerse L1 assignment, ALE platform and task, and OpenRUA LIBERO suite and goal. Repeated starts for the same goal share a row. A split collision or unmatched catalog entry fails the refresh.
- To reproduce the directory checks, add `--harbor-root DIR` with Harbor 0.26.0 installed. Provide the pinned EFE tasks under `DIR/efe` and the converter outputs under `DIR/{robowild,embodiedbench,embodiverse,ale,openrua}`. The checker resolves every path with RoboRSI, loads each task in Harbor and checks names, instructions and verifier isolation. Container execution, models, assets and licenses require separate validation.
- `data/task-index.json` holds public task definitions grouped by source. It omits individual split assignments. Search, environment filters and page numbers are shareable in the URL. The run config count uses the benchmark and experimental recipe files from `python -m ruainfra list tasks --json`. It excludes tutorials and counts each file once, including variants. Run commands assume a checkout of the displayed revision with its dependencies and assets installed.
- `data/coverage.json` contains the snapshot. `data/catalog-counts.csv` compares catalog and default counts by environment. `data/environment-counts.csv` covers default splits and `data/efe-reference.csv` gives the EFE scopes. The optional audit directory holds private split assignments, full directory paths and native settings. Keep it outside the site. Native runs, PEAR and Neso starts, and LIBERO Sim variants remain in the audit to avoid double-counting shared tasks. The Harbor totals exclude real-world recordings, SFT, user data and arbitrary perturbations.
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
