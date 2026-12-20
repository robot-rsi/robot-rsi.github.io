const $ = selector => document.querySelector(selector);
const $$ = selector => document.querySelectorAll(selector);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const src = (item, ext) => 'assets/media/' + item.file + '.' + ext;
const wrap = (n, length) => (n + length) % length;

// Posters stay in place while the browser buffers a clip or blocks autoplay.
function playClip(tile) {
  if (tile.querySelector('video')) return;
  const video = document.createElement('video');
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.src = tile.dataset.video;
  video.onplaying = () => tile.classList.add('playing');
  (tile.querySelector('.img') || tile).append(video);
  video.play().catch(() => video.remove());
}
function stopClip(tile) {
  const video = tile.querySelector('video');
  if (!video) return;
  tile.classList.remove('playing');
  video.onplaying = null;
  video.pause();
  video.removeAttribute('src');
  video.load();
  video.remove();
}

function setupWall(items, openDemo) {
  const wall = $('#wall');
  const motion = $('#motion');
  let paused = reduced.matches;
  let visible = true;
  const candidates = new Set();
  let observer;
  let highlighted;

  // Limit decoding to four tiles on the uncovered side of the EFE wall.
  function sync() {
    const stopped = paused || !visible || document.hidden || !!$('dialog[open]');
    wall.classList.toggle('paused', stopped);
    const active = new Set();
    if (!stopped) {
      if (highlighted) active.add(highlighted);
      // Spread playback over columns, keeping a clip running while it is visible.
      const columns = new Set();
      for (const tile of candidates) {
        if (active.size >= 4) break;
        if (columns.has(tile.parentElement)) continue;
        columns.add(tile.parentElement);
        active.add(tile);
      }
      for (const tile of candidates) {
        if (active.size >= 4) break;
        active.add(tile);
      }
    }
    for (const video of wall.querySelectorAll('video')) {
      if (!active.has(video.parentElement)) stopClip(video.parentElement);
    }
    active.forEach(playClip);
  }
  function draw() {
    observer?.disconnect();
    candidates.clear();
    highlighted = null;
    sync();
    const small = innerWidth <= 760;
    const gap = small ? 10 : 12;
    const width = Math.round(Math.min(320, Math.max(small ? 130 : 180, innerWidth * (small ? .31 : .168))));
    const stride = width * .75 + gap;
    wall.style.setProperty('--tw', width + 'px');
    wall.style.setProperty('--wg', gap + 'px');
    const columns = Math.ceil(wall.offsetWidth / (width + gap)) + 1;
    // Adjacent columns draw from disjoint sets, even when their heights change.
    const groups = [[], [], []];
    items.forEach((_, i) => groups[Math.floor(i * groups.length / items.length)].push(i));
    const fragment = document.createDocumentFragment();
    for (let col = 0; col < columns; col++) {
      const group = groups[col % groups.length];
      const rows = group.length * Math.ceil(wall.offsetHeight / (stride * group.length));
      const column = document.createElement('div');
      column.className = 'wall-col' + (col % 2 ? ' down' : '');
      const duration = rows * stride / [8, 10, 9, 7][col % 4];
      column.style.setProperty('--dur', duration + 's');
      column.style.setProperty('--delay', -(col * .31 % 1) * duration + 's');
      // Two identical runs meet at the midpoint of the CSS animation.
      for (let row = 0; row < rows * 2; row++) {
        const i = group[row % group.length];
        const item = items[i];
        const tile = document.createElement('button');
        tile.tabIndex = -1;
        tile.className = 'wt';
        tile.dataset.video = src(item, 'mp4');
        tile.innerHTML = '<img alt="" src="' + src(item, 'jpg') + '"><span class="tag">' +
          item.suite + '</span><span class="ttl">' + item.name + '</span>';
        tile.onclick = () => openDemo(i);
        tile.onpointerenter = () => { highlighted = tile; sync(); };
        tile.onpointerleave = () => { highlighted = null; sync(); };
        column.append(tile);
      }
      fragment.append(column);
    }
    wall.replaceChildren(fragment);
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.intersectionRatio >= .5) candidates.add(entry.target);
        else candidates.delete(entry.target);
      }
      sync();
    }, { threshold: .5, rootMargin: small ? '0px' : '0px 0px 0px -48%' });
    wall.querySelectorAll('.wt').forEach(tile => observer.observe(tile));
  }
  function setPaused(value) {
    paused = value;
    motion.title = paused ? 'Play motion' : 'Pause motion';
    motion.setAttribute('aria-label', motion.title);
    motion.querySelector('path').setAttribute('d', paused ? 'M6 4l13 8-13 8Z' : 'M6 5h4v14H6zM14 5h4v14h-4z');
    sync();
  }
  motion.onclick = () => setPaused(!paused);
  reduced.onchange = event => setPaused(event.matches);
  setPaused(paused);
  draw();
  let resize;
  let lastWidth = innerWidth;
  window.addEventListener('resize', () => {
    if (innerWidth <= 760 && innerWidth === lastWidth) return;
    lastWidth = innerWidth;
    clearTimeout(resize);
    resize = setTimeout(draw, 180);
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe($('#top'));
  document.addEventListener('visibilitychange', sync);
  const modalObserver = new MutationObserver(sync);
  $$('dialog').forEach(dialog => modalObserver.observe(dialog, { attributes: true, attributeFilter: ['open'] }));
}

export { setupWall, playClip, stopClip };
