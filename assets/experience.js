// Preserve links shared before the task library absorbed the old experience picker.
const query = new URLSearchParams(location.search);
const source = query.get('source');
const old = location.hash.slice(1);
let target = old;
if (!old || ['experience','presets','collection'].includes(old)) {
  const data = {agent:'agent-tasks',real:'recordings',sft:'demonstrations'};
  if (source==='sim' || query.has('suite') || (!source && old==='collection')) {
    const filters = new URLSearchParams();
    if (query.get('suite')) filters.set('env',query.get('suite'));
    if (query.get('tasks')) filters.set('selected',query.get('tasks'));
    target=filters.size?'tasks?'+filters:'tasks';
  } else target=Object.hasOwn(data,source)?data[source]:'tasks';
}
location.replace('coverage.html#'+target);
