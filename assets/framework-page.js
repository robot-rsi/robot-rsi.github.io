import './shared.js?v=33';
import {makeLibrary,methods} from './recipes.js?v=42';
import {tracks,recipes,revise} from './blocks.js?v=46';
import { $,loadEnvironments,goalPicker,drawFramework,experienceTitle } from './components.js?v=46';
import { readBuild,remember } from './state.js?v=46';

const library=makeLibrary(await loadEnvironments());
const chosen=$('#flow-choice');
let state=readBuild(library);
function show(next) {
  state=next;
  const b=state.blocks;
  updateGoals(state);
  const values=b?tracks[b.track].recipes:[state.method];
  const flows=values.map(id=>!b || id===b.recipe?state:revise(library,state,'recipe',id));
  chosen.replaceChildren(...flows.map((s,i)=>{
    const name=b?recipes[values[i]].name:methods[state.method].name;
    const option=new Option(s?name+' · '+experienceTitle(s):name,i);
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
