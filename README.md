# RoboRSI

Run the static site from this directory and open [the preview](http://localhost:8871/).

```sh
python3 -m http.server 8871 --bind 127.0.0.1
```

## Build and run a recipe

The [builder](http://localhost:8871/builder.html) targets the RoboRSI v2 configuration format at [52b9d9577](https://github.com/williamzhangNU/robo_rsi/tree/52b9d9577b1af0a27e9b276e1b894f1cbe793aec). GitHub links require access to the source repository.

- Pick a goal and a task. Available methods depend on the data and the goal. **Load example** opens a starting combination in the same editor. A model-training recipe can mix simulator tasks across suites. PEAR and Neso check checkpoints and count episode repeats.
- For [custom ENPIRE](http://localhost:8871/builder.html?goal=policy&tasks=my-episodes), point Settings to labeled episodes, a practice sim and a compatible private evaluation target. To supply a different task and starting states, enable separate folders. The task and environment must agree on horizon, observations and actions. FR3 regrasp uses its own scorer. An EFE environment ID alone cannot provide those ENPIRE inputs.
- File and folder names refer to the machine running RoboRSI. Custom paths stay in session storage in the current tab. The site never uploads data or starts jobs. Sample paths require prepared artifacts.
- **View YAML** displays the exact files and a Bash command that creates a unique file for each run. **How to run** opens the matching guide with prerequisites, data preparation, downloads, validation and launch commands. Save files at the checkout root. GEPA + GRPO uses two files in order and shares a published harness through the registry.
- [First run](http://localhost:8871/guide.html#quickstart) uses the official local number example. [Reference](http://localhost:8871/guide.html#reference) includes source configuration search and Harbor split IDs.

## Update the site

Edit shared layout in `index.html` and guide markup in `tools/guide.html`. Regenerate the other pages using `python3 tools/build_pages.py`. The site has no runtime package or build dependency.

- `tools/sync_catalog.py` reads the source CLI catalog and snapshots editable v2 run sections into `assets/catalog.js`. It also refreshes `data/configs.json` and `data/splits.json`. Review generated data before publishing. A v2 `file` override replaces each named section as a whole.
- `assets/recipes.js` defines capabilities, tasks and starter combinations. `assets/compiler.js` binds inputs and emits YAML and commands. `assets/state.js` carries the same selection through the builder, workflow and guide.
- `assets/run.js` describes prerequisites. `assets/guide.js` renders first-run, selected-run and reference views. Recheck data generation, image tags and model-server flags when changing the upstream revision.
- `assets/efe.css` contains the EFE template. Local styles are in `assets/site.css`, `assets/builder.css` and `assets/guide.css`.
- `data/environments.json` maps 57 EFE tasks to local media. To refresh it, run `python tools/sync_environments.py /path/to/EFE/docs/assets` with the source EFE package installed. Keep the JPG and MP4 files in `assets/media/`.

### Validation

Use Python 3.11+ with PyYAML, the source package and the benchmark and recipe plugins installed in its virtual environment. Use Node 22.13+ for the JavaScript checks. Set `NODE` if the preferred binary is outside PATH.

```sh
python tools/sync_catalog.py ../robo_rsi
python tools/build_pages.py
python tools/check_recipes.py ../robo_rsi
```

The checks exercise selection round trips, custom paths, Bash syntax, EFE target creation and the RoboRSI CLI. They create temporary YAML files under the training checkout and remove them automatically. The CLI's `--explain` validates configuration without running trials. Training hardware, datasets, model access and images still need independent setup.

## Credits

The template, inner robot-arm mark and task illustrations come from [Embodied First Exam](https://www.embodied-first-exam.ai/). Clips illustrate task goals and carry no RoboRSI performance claims. Local Bricolage Grotesque, Inter and JetBrains Mono files include their SIL Open Font Licenses in `assets/fonts/`.
