"""Draw the task map at build time. Keep exact counts on each collection link."""
from html import escape
from math import ceil, sqrt


TASKS_PER_CELL = 10


def task_map(collections, counts):
    # Fill columns top to bottom. Each colored area is one keyboard link,
    # independent of the number of cells it contains.
    total = sum(counts.values())
    cells = {key: max(1, round(n / TASKS_PER_CELL)) for key, n in counts.items()}
    area = sum(cells.values())
    height = max(1, round(sqrt(area / 3.6)))
    width = ceil(area / height)
    lines = [f'<svg class="task-map" viewBox="0 0 {10 * width} {10 * height}" role="group" '
             f'aria-label="{total:,} tasks, around {TASKS_PER_CELL} tasks per square. Choose a collection.">']
    start = 0
    for key, n in counts.items():
        stop = start + cells[key]
        label = f'{escape(collections[key]["name"])} · {n:,} tasks'
        lines += [
            f'<a href="coverage.html#{key}" class="source-{key}" data-size="{n}" aria-label="{label}">',
            f'<pattern id="cells-{key}" width="10" height="10" patternUnits="userSpaceOnUse">'
            '<rect x="1" y="1" width="8" height="8" rx="2" fill="currentColor"/></pattern>',
        ]
        # One partial column at each end and one rectangle for all full columns.
        pos = start
        while pos < stop:
            col, row = divmod(pos, height)
            cols = (stop - pos) // height if row == 0 else 0
            rows = height if cols else min(stop - pos, height - row)
            cols = max(cols, 1)
            lines.append(f'<rect x="{10 * col}" y="{10 * row}" width="{10 * cols}" height="{10 * rows}" '
                         f'fill="url(#cells-{key})"/>')
            pos += rows * cols
        lines.append('</a>')
        start = stop
    lines.append('</svg>')
    return '\n          '.join(lines)


def overview(coverage, counts):
    collections = coverage['library']
    configs = sum(map(len, coverage['configs'].values()))
    return f'''      <div class="coverage-overview">
        <div class="key-figures">
          <h2><a href="coverage.html#tasks"><strong id="catalog-count">{sum(counts.values()):,}</strong> tasks
            <svg class="line" aria-hidden="true"><use href="#out"/></svg></a></h2>
          <div class="metrics">
            <a href="coverage.html#collections"><b>{len(counts)}</b>Collections</a>
            <a href="coverage.html#configs"><b>{configs}</b>Run configs</a>
          </div>
        </div>
        <figure class="map-wrap">
          {task_map(collections, counts)}
          <figcaption>
            <span id="map-readout">≈ {TASKS_PER_CELL} tasks per square</span>
            <a class="doc-link" href="coverage.html">Open task library →</a>
          </figcaption>
        </figure>
      </div>'''
