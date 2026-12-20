import './shared.js?v=33';
import {makeLibrary,methods,pool,compatible,compose,forGoal} from './recipes.js?v=33';
import { $,loadEnvironments,goalPicker,setPressed,drawFramework,taskTitle } from './components.js?v=33';
import { readRecipe,remember } from './state.js?v=33';

const library=makeLibrary(await loadEnvironments());
const chosen=$('#flow-choice');
let state=readRecipe(library);
function show(current) {
  const flows=[current];
  const seen=new Set([current.method]);
  for (const t of pool(library,current.goal)) {
    for (const method of compatible(current.goal,[t])) {
      if (seen.has(method)) continue;
      seen.add(method);
      const same=compatible(current.goal,current.tasks).includes(method);
      flows.push(compose(current.goal,same?current.tasks:[t],{...current,method}));
    }
  }
  chosen.replaceChildren(...flows.map((s,i)=>new Option(methods[s.method].name+' · '+taskTitle(s),i)));
  chosen.onchange=()=>{
    state=flows[chosen.selectedIndex];
    setPressed('[data-goal]','goal',state.goal);
    $('#mobile-goal').value=state.goal;
    drawFramework(state);
    $('#edit-flow').href='builder.html?'+(state.missing?location.search.slice(1):remember(state));
  };
  chosen.onchange();
}
goalPicker(goal=>show(forGoal(library,goal,state)));
show(state);
