import {recipeQuery, readRecipe} from './state.js?v=33';
import './shared.js?v=33';
import { makeLibrary, compose, compatible, methods, selectTasks } from './recipes.js?v=33';
import { $, $$, icon, loadEnvironments, tile } from './components.js?v=33';
import { stopClip } from './tasks.js?v=33';

const envs = await loadEnvironments();
const library = makeLibrary(envs);
const previous = readRecipe(library);
const selected = new Map();
const direct = new URLSearchParams(location.search).has('source');
const previousSource=previous.tasks[0]?.source;
if (direct) selected.set(previousSource, previous.tasks);
let source = Object.hasOwn({sim:1,agent:1,sft:1,real:1},previousSource) ? previousSource : 'sim';
let visible;
const grid = $('#all-tasks');
for (const suite of new Set(envs.map(t=>t.suite))) $('#suite').add(new Option(suite,suite));

function sync() {
  const tasks = selected.get(source) || [];
  for (const button of $$('#all-tasks .task-piece')) {
    const active = tasks.some(task=>task.id === button.dataset.id);
    button.setAttribute('aria-pressed',active);
    button.querySelector('.badge').innerHTML = icon(active ? 'check' : 'add');
  }
  const build = $('#build-selection');
  const label = source === 'sim' && tasks.length ? ' · ' + tasks.length + (tasks.length > 1 ? ' tasks' : ' task') : '';
  build.textContent = 'Build recipe' + label + ' →';
  build.setAttribute('aria-disabled',!tasks.length);
  if (tasks.length) {
    const goal=compatible(previous.goal,tasks).length ? previous.goal : methods[compatible(null,tasks)[0]].goal;
    build.href='builder.html?'+recipeQuery(compose(goal,tasks,previous));
  }
  else build.removeAttribute('href');
  $('#clear-all').disabled = !tasks.length;
  $('#clear-all').textContent = 'Clear';
  $('#add-all').hidden = source !== 'sim';
  $('#add-all').disabled = !visible.some(t=>!tasks.includes(t));
  $('#add-all').textContent = 'Add all' + (visible.length ? ' ' + visible.length : '');
}
function render() {
  for (const card of $$('.experience')) {
    const active = card.dataset.source === source;
    card.classList.toggle('selected',active);
    if (active) card.setAttribute('aria-current','true');
    else card.removeAttribute('aria-current');
  }
  $('.catalog-tools').hidden = source !== 'sim';
  $('#collection-title').textContent = {sim:'Simulator tasks',agent:'Agent tasks',sft:'SFT data',real:'Real-world data'}[source];
  const suite = $('#suite').value;
  const term = $('#find').value.trim().toLowerCase();
  visible = source === 'sim' ? library.filter(t=>t.kind==='env').filter(t=>(!suite || suite === t.suite) && [t.suite,t.name,t.id].join(' ').toLowerCase().includes(term)) : library.filter(t=>t.source===source);
  grid.querySelectorAll('.task-piece').forEach(stopClip);
  grid.replaceChildren();
  for (const task of visible) {
    const button = tile(task,true);
    button.onclick = () => {
      const tasks = selected.get(source) || [];
      selected.set(source,selectTasks(tasks,task));
      sync();
    };
    grid.append(button);
  }
  if (!visible.length) grid.textContent = 'No matching tasks.';
  sync();
}
for (const card of $$('.experience')) card.onclick = () => {source = card.dataset.source; render();};
$('#find').oninput = $('#suite').onchange = render;
$('#clear-all').onclick = () => {selected.delete(source);sync();};
$('#add-all').onclick = () => {selected.set(source,[...new Set([...(selected.get(source) || []),...visible])]); sync();};
render();
