"""Rebuild the standalone pages using the same navigation and sections as the homepage."""

import json
import re
from pathlib import Path
from textwrap import indent

from support import render_support
from task_map import overview
from task_library import merge_library
from sync_environments import control_tasks

ROOT = Path(__file__).resolve().parents[1]
home = (ROOT / "index.html").read_text()
# Render the tab icon from the same orange loop and robot arm as the wordmark.
mark = (ROOT / "assets/roborsi.svg").read_text().replace(' id="roborsi"', '')
mark = mark.replace('<title>RoboRSI</title>', '<title>RoboRSI</title>\n  <rect width="32" height="32" rx="8" fill="#0f141a"/>')
for color, value in [('ink', '#f4f6f9'), ('priv', '#ff7b4f'), ('std', '#4fc1d4')]:
    mark = re.sub(rf'var\(--{color}, [^)]+\)', value, mark)
(ROOT / "assets/mark.svg").write_text(mark)
coverage = json.loads((ROOT / "data/coverage.json").read_text())
collections = coverage['collections']
release = {key: sum(source['splits']) for key, source in collections.items()}
index = json.loads((ROOT / 'data/task-index.json').read_text())
if index.keys() != collections.keys():
    raise ValueError('Task index and collection list differ')
for key, size in release.items():
    group = index[key]
    if size != collections[key]['directories'] or size != len(group.get('included', group['rows'])):
        raise ValueError(f"Release inventory mismatch for {key}")
for source in collections.values():
    selected = {row[0]: row[-1] for row in source['rows']}
    subset = {env: n for env, _, n, _ in source['catalog'] if n}
    if selected != subset or sum(subset.values()) != sum(source['splits']):
        raise ValueError(f"Split total mismatch for {source['name']}")
    if any(n > total or bases > total for _, bases, n, total in source['catalog']):
        raise ValueError(f"Invalid catalog counts for {source['name']}")
folders = json.loads((ROOT / 'data/robouniverse.json').read_text())
library, aliases = merge_library(coverage, index, folders)
if library != coverage['library'] or aliases != index['efe_rl']['aliases']:
    raise ValueError('Refresh the merged task library with tools/sync_coverage.py')
totals = {key: sum(n for _, n in group['rows']) for key, group in library.items()}
environments = json.loads((ROOT / "data/environments.json").read_text())
home = re.sub(r'(<span id="hero-task-count">)[^<]*', rf'\g<1>{sum(totals.values()):,} tasks', home)
efe = index['efe']
if (efe.get('controls') != control_tasks(efe['rows'], environments)
        or len(efe['controls']) != coverage['native']['vla']):
    raise ValueError('Refresh the VLA mapping with tools/sync_coverage.py')
start = home.index('\n', home.index('    <section class="section band" id="experience">'))
end = home.index('    </section>', start)
home = '\n'.join((home[:start], overview(coverage, totals), render_support(coverage, home=True), home[end:]))
architecture = (ROOT / "tools/architecture.html").read_text().strip()
start = home.index('      <!-- architecture -->')
end = home.index('    </section>', start)
home = home[:start] + '      <!-- architecture -->\n' + indent(architecture, '      ') + '\n' + home[end:]
(ROOT / "index.html").write_text(home)


def part(start, end):
    pos = home.index(start)
    return home[pos : home.index(end, pos)]


def nav(page):
    markup = part('  <nav class="nav"', "  <main>")
    active = ' class="active" aria-current="page"'
    return markup.replace(active, "").replace(f'href="{page}.html"', f'href="{page}.html"{active}')


def page(name, title, script, content, dialogs=""):
    head = part("<!doctype", '  <nav class="nav"')
    head = re.sub(r"<title>.*?</title>", f"<title>{title} · RoboRSI</title>", head)
    head = head.replace("assets/builder.js", f"assets/{script}.js").replace(
        "<body>", f'<body class="standalone {name}-page">'
    )
    if name != "framework":
        head = re.sub(r'  <link [^>]+href="assets/architecture.css[^>]+>\n', '', head)
    if name == "guide":
        head = head.replace("</head>", '  <link rel="stylesheet" href="assets/guide.css?v=48">\n</head>')
    if name == "coverage":
        head = head.replace("</head>", '  <link rel="stylesheet" href="assets/coverage.css?v=57">\n</head>')
    body = content if name == "guide" else content.replace("<h2", "<h1", 1).replace("</h2>", "</h1>", 1)
    footer = part("  <footer", '  <dialog class="ol-card" id="demo"')
    repo = home[home.index('  <dialog class="ol-card" id="repo"') :]
    html = head + nav(name) + "  <main>\n" + body + "  </main>\n\n" + footer + dialogs + repo
    (ROOT / (name + ".html")).write_text(html)


builder = part('    <section class="section band" id="configure"', '  </main>').replace(
    'class="section band"', 'class="section"', 1
)
dialogs = part('  <dialog class="ol-card" id="catalog"', '  <dialog class="ol-card" id="repo"')
builder = builder.replace(
    "      <noscript>",
    """      <div class="builder-foot">
        <a class="doc-link" href="framework.html" id="view-framework">View this workflow →</a>
      </div>
      <noscript>""",
)
page("builder", "Get Started Quickly", "builder", builder, dialogs)

picker = part('      <div class="goal-picker"', '      <div id="workbench">')
diagram = (ROOT / "tools/workflow.html").read_text()
page(
    "framework",
    "Framework",
    "framework-page",
    '    <section class="section" id="framework">\n'
    + re.sub(
        r'<a [^>]+id="view-framework".*?</a>',
        """<a class="doc-link arch-brief" href="assets/roborsi-framework-overview.png" download><svg class="line" aria-hidden="true"><use href="#down"/></svg>Download</a>
          <a class="doc-link arch-detail" href="assets/roborsi-framework.png" download><svg class="line" aria-hidden="true"><use href="#down"/></svg>Download</a>""",
        part("      <!-- architecture -->", "    </section>"),
    )
    + """      <h2 id="workflow">Recipe workflow</h2>
"""
    + picker
    + """      <div class="flow-controls">
        <label>Workflow <select id="flow-choice"></select></label>
        <a class="btn primary" id="edit-flow" href="builder.html">Open in builder →</a>
      </div>
"""
    + diagram
    + """    </section>
""",
)

page("coverage", "Task library", "coverage",
     (ROOT / "tools/coverage.html").read_text().replace('<!-- integrations -->', render_support(coverage)))

page("guide", "Training guide", "guide", (ROOT / "tools/guide.html").read_text())
