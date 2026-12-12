import fs from 'node:fs';
import './build-profile-preview.mjs';
const out='production/canopy-profile-live';fs.mkdirSync(out,{recursive:true});
let html=fs.readFileSync('production/canopy-profile-review/index.html','utf8').replace('<p role="note">Canopy Crown integration preview · no rewards issued</p>','').replace('/canopy-profile-review/studio.mjs','/scripts/tree-profile-studio-v21.js').replace('id="badge-size" type="range" min="200"','id="badge-size" type="range" min="120"');
html=html.replace('</head>','<style>[hidden]{display:none!important}</style></head>');
let js=fs.readFileSync('production/canopy-profile-review/studio.mjs','utf8');
js=js.replace("import {RIBBONS,ribbonDimensions,defaultRibbonPosition,constrainRibbonPosition,drawRibbon} from '/scripts/profile-ribbons-v2.js';",`import * as regularRibbons from '/scripts/profile-ribbons-v2.js';
import * as crownRibbons from '/scripts/canopy-crown/approved-ribbons.mjs';
function crownTier(){const c=access.state.crown?.find(c=>c.id===$('border-theme').value);return c?.asset?.endsWith('/contender.png')?'contender':c?.asset?.endsWith('/champion.png')?'champion':null;}
function ribbonModule(){return crownTier()==='contender'?crownRibbons:regularRibbons;}
function ribbonDimensions(...a){return ribbonModule().ribbonDimensions(...a);}
function defaultRibbonPosition(...a){return ribbonModule().defaultRibbonPosition(...a);}
function constrainRibbonPosition(...a){return ribbonModule().constrainRibbonPosition(...a);}
function drawRibbon(...a){if(crownTier()!=='champion')return ribbonModule().drawRibbon(...a);}
`);
js=js.replace('for(const design of RIBBONS)', 'for(const design of regularRibbons.RIBBONS)').replace('selectedRibbon=RIBBONS.find','selectedRibbon=ribbonModule().RIBBONS.find');
js=js.replace('ribbonDirection=direction;ribbonPosition=null',"ribbonDirection=crownTier()==='contender'?'bottom':direction;ribbonPosition=null");
js=js.replace("if(exporting)return;\n selectedRibbon=", "if(exporting||crownTier()==='champion')return;\n selectedRibbon=");
js=js.replace("const key=$('border-theme').value;borderArt", "const key=$('border-theme').value;syncCrownRibbon();borderArt");
js=js.replace("if(c.kind!=='badge')continue;", "if(c.kind!=='badge'||c.asset.endsWith('/contender-badge.svg'))continue;");
js=js.replace("small.textContent='Earned';b.append(img,label,small);b.addEventListener('click',()=>selectArt(choice,b));gallery.append(b)","small.textContent='Earned';b.append(img,label,small);b.addEventListener('click',()=>{if(c.asset.endsWith('/champion-badge.svg')){$('badge-size').value='180';badgePosition={x:230,y:270};}void selectArt(choice,b);});gallery.append(b)");
js=js.replace("select.value='gold';borderVersion++", "select.value='gold';syncCrownRibbon();borderVersion++");
js+=`
let previousCrownTier=null;
function syncCrownRibbon(){
 const tier=crownTier();if(!tier&&!previousCrownTier)return;previousCrownTier=tier;selectedRibbon=null;ribbonPosition=null;ribbonAlpha=null;
 ribbonDirection=tier==='contender'?'bottom':'top';
 $('ribbon-top').hidden=!!tier;$('edit-ribbon').hidden=tier==='champion';
 if(tier==='champion')showTools('photo');
 $('ribbon-design').replaceChildren(new Option('No ribbon','none'));
 for(const r of ribbonModule().RIBBONS)$('ribbon-design').add(new Option(r.secondary?r.secondary+' · '+r.label:r.label,r.id));
 $('ribbon-size').value=tier==='contender'?'820':'760';
 if(tier){void selectArt({name:'No badge',url:null},null);}
 $('ribbon-move-help').textContent=tier==='contender'?'Contender ribbons follow the bottom rim, keeping the title clear.':tier==='champion'?'The Champion belt stays clear; ribbons are unavailable.':'Choose a top or bottom position, then drag or fine-tune with the sliders.';
 draw();controls();
}
`;
fs.writeFileSync(out+'/index.html',html);fs.writeFileSync(out+'/studio.mjs',js);
fs.copyFileSync('production/canopy-artwork-demo/contender-title.png',out+'/contender.png');
fs.copyFileSync('production/canopy-artwork-demo/champion-belt-rim.png',out+'/champion.png');
fs.copyFileSync('scripts/canopy-crown/demo-ribbons.mjs',out+'/approved-ribbons.mjs');
console.log('Built earned Profile Studio integration from verified v20.');
