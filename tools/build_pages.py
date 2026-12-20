"""Rebuild the standalone pages using the same navigation and sections as the homepage."""

from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
home = (ROOT / "index.html").read_text()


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
    if name == "guide":
        head = head.replace("</head>", '  <link rel="stylesheet" href="assets/guide.css?v=33">\n</head>')
    body = content if name == "guide" else content.replace("<h2>", "<h1>", 1).replace("</h2>", "</h1>", 1)
    footer = part("  <footer", '  <dialog class="ol-card" id="demo"')
    repo = home[home.index('  <dialog class="ol-card" id="repo"') :]
    html = head + nav(name) + "  <main>\n" + body + "  </main>\n\n" + footer + dialogs + repo
    (ROOT / (name + ".html")).write_text(html)


builder = part(
    '    <section class="section" id="configure"', '    <section class="section band" id="framework"'
)
dialogs = part('  <dialog class="ol-card" id="catalog"', '  <dialog class="ol-card" id="repo"')
builder = builder.replace(
    "      <noscript>",
    """      <div class="builder-foot">
        <a class="doc-link" href="framework.html" id="view-framework">View this workflow →</a>
      </div>
      <noscript>""",
)
page("builder", "Recipe builder", "builder", builder, dialogs)

picker = part('      <div class="goal-picker"', '      <div id="workbench">')
diagram = part('      <figure id="diagram"', "    </section>")
page(
    "framework",
    "Framework",
    "framework-page",
    """    <section class="section" id="framework">
      <div class="sec-head">
        <div class="sec-title"><h2>The RoboRSI framework</h2></div>
        <a class="doc-link" href="guide.html#framework">Training loops ↗</a>
      </div>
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

cards = part('      <div class="experience-grid">', "    </section>").replace("#configure", "#collection")
search = part('    <div class="catalog-tools">', '    <div id="all-tasks">')
page(
    "experience",
    "Experience",
    "experience",
    """    <section class="section" id="experience">
      <div class="sec-head">
        <div class="sec-title"><h2>Learn from diverse experience</h2></div>
        <a class="doc-link" href="builder.html?goal=model&tasks=my-harbor">Use your own tasks ↗</a>
      </div>
"""
    + cards
    + """      <div id="collection">
        <div class="collection-toolbar">
        <div class="collection-head">
          <h2 id="collection-title">Simulator tasks</h2>
"""
    + search
    + """        </div>
        <div class="collection-actions">
          <button id="clear-all" class="link-btn">Clear selection</button>
          <button id="add-all" class="link-btn">Add all</button>
          <a id="build-selection" class="btn primary" href="builder.html">Build recipe →</a>
        </div>
        </div>
        <div id="all-tasks"></div>
      </div>
    </section>
""",
)

page("guide", "Training guide", "guide", (ROOT / "tools/guide.html").read_text())
