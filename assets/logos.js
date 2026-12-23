// Share marks across the recipe builder, task library and guide.
// The names and source URLs for the local originals are in logos/README.md.
const files={
  efe:'efe.svg',fast:'fast-rua.svg',libero:'libero.png',universe:'robouniverse.svg',
  openai:'openai.svg',robowild:'robowild.png',openrua:'openrua.svg',embodiedbench:'embodiedbench.png',
  embodiverse:'embodiverse.svg',ale:'ale.png',harbor:'harbor.svg',franka:'franka.svg',
  aspire:'aspire.svg',gepa:'gepa.svg',neso:'neso.png',pear:'pear.svg',enpire:'enpire.svg',
  codex:'codex.png',qwen:'qwen.png',skyrl:'skyrl.png',titan:'torchtitan.svg',tinker:'tinker.png',
};
const sources={
  efe_rl:'efe',robocasa:'fast',robodojo:'fast',robotwin:'fast',
  'efe-raw':'efe','efe-tool':'efe',episodes:'efe',spatial:'libero',kitchen:'libero',
  nav:'embodiedbench','my-harbor':'harbor',
  skills:'aspire','my-tables':'aspire',table:'franka',grasp:'franka',camera:'franka',
};
const examples={'neso-training':'neso',real2sim2real:'franka',coevolve:'gepa'};

export function logo(key) {
  if (!Object.hasOwn(files,key)) return '';
  return '<img class="project-logo logo-'+key+'" src="assets/logos/'+files[key]+'" alt="" draggable="false">';
}
export const dataLogo=id=>logo(sources[id]||id);
export const exampleLogo=key=>logo(examples[key]||sources[key]||key);
export const modelLogo=id=>logo(/^q\d+$/.test(id)?'qwen':id==='stage4'?'neso':id);
