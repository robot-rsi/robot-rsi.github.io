import './shared.js?v=55';
import {projects,projectFor} from './examples.js?v=55';
import {makeLibrary,methods} from './recipes.js?v=55';
import {choicesFor,recipes,revise} from './blocks.js?v=55';
import { $,loadEnvironments,goalPicker,drawFramework,experienceTitle } from './components.js?v=55';
import { readBuild,remember } from './state.js?v=55';

const library=makeLibrary(await loadEnvironments());
const chosen=$('#flow-choice');
let state=readBuild(library);
function show(next) {
  state=next;
  const b=state.blocks;
  updateGoals(state);
  const values=b?choicesFor(b,'recipe'):[state.method];
  const flows=values.map(id=>!b || id===b.recipe?state:revise(library,state,'recipe',id));
  chosen.replaceChildren(...flows.map((s,i)=>{
    const name=b?recipes[values[i]].name:methods[state.method].name;
    const title=s?[s.blocks?.track==='harness'?null:projects[projectFor(s)],name,experienceTitle(s)].filter(Boolean).join(' · '):name;
    const option=new Option(title,i);
    option.disabled=!s;
    return option;
  }));
  chosen.selectedIndex=flows.indexOf(state);
  chosen.onchange=()=>{if (flows[chosen.selectedIndex]) show(flows[chosen.selectedIndex]);};
  drawFramework(state);
  $('#edit-flow').href='builder.html?'+remember(state);
}
const updateGoals=goalPicker(track=>show(revise(library,state,'track',track)));
show(state);
