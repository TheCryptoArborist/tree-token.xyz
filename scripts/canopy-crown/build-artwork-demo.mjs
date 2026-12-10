import fs from 'node:fs';
import './build-profile-preview.mjs';
const out='production/canopy-artwork-demo';fs.mkdirSync(out,{recursive:true});
let html=fs.readFileSync('production/canopy-profile-review/index.html','utf8');
html=html.replace('/canopy-profile-review/studio.mjs','/canopy-artwork-demo/studio.mjs').replace('Tree Profile Studio · Tree Arcade','Canopy Crown Artwork Demo').replace('Canopy Crown integration preview · no rewards issued', 'Artwork demo only · No wallet connection · No rewards granted').replace('<h1>Tree Profile Studio</h1>','<h1>Try your Crown look.</h1>');
html=html.replace('</head>',`<style>.studio-access,.studio-site-header,#art-gallery>.art-category:not(#studio-crown-rewards){display:none!important}.demo-picker{padding:20px;border:1px solid #cabd69;border-radius:14px;background:#183e30;margin:16px 0}.demo-picker button[aria-pressed="true"]{outline:3px solid #fff1a0}.demo-picker p{margin:8px 0}main{padding-top:24px!important}</style></head>`);
html=html.replace('<div class="studio-layout">',`<section class="demo-picker" aria-label="Preview reward artwork"><h2>Choose a look</h2><p>Try the revised artwork with your photo. Downloads are previews, not proof of a tournament award.</p><div class="inline"><button type="button" data-demo-tier="contender" aria-pressed="true">Preview Contender</button><button type="button" data-demo-tier="champion" aria-pressed="false">Preview Champion</button></div><label style="display:flex;gap:10px;align-items:center;margin-top:16px"><input type="checkbox" id="demo-show-badge" style="width:auto"> Show badge (optional)</label><p>Badges start smaller. You can resize or move them using the Badge controls.</p></section><div class="studio-layout">`);
html=html.replace('Your photo. Your border. Your Tree.','Compare the Contender and Champion designs.');
// The demo never loads the wallet/navigation bridge or touches shared sessions.
html=html.replace('<script defer src="/scripts/profile-site-nav.js"></script>','');
html=html.replace('id="badge-size" type="range" min="200" max="340" value="280"','id="badge-size" type="range" min="120" max="340" value="180"');
html=html.replace('id="ribbon-size" type="range" min="420" max="820" value="760"','id="ribbon-size" type="range" min="420" max="820" value="820"').replace('id="ribbon-top"','hidden id="ribbon-top"');
html=html.replace('Add a ribbon to make it yours.','Add a bottom ribbon to the Contender; the Champion keeps its championship belt.').replace('Choose a top or bottom position, then drag or fine-tune with the sliders.','Contender ribbons sit along the bottom rim, leaving the tournament name clear above.').replace('<div class="preview-tool-switch"', '<p id="demo-ribbon-note" class="small" hidden>The Champion keeps its championship belt clear. Ribbons are available on the Contender.</p><div class="preview-tool-switch"');
fs.writeFileSync(out+'/index.html',html);
let js=fs.readFileSync('production/canopy-profile-review/studio.mjs','utf8').replace("'/scripts/canopy-crown/profile-studio-access.mjs'","'/canopy-artwork-demo/access.mjs'").replace("small.textContent='Earned'","small.textContent='Artwork preview'").replace("?'tree-profile-frame.png':'tree-profile-picture.png'","?'canopy-artwork-demo-frame.png':'canopy-artwork-demo-picture.png'");
js=js.replace("'/scripts/profile-ribbons-v2.js'","'/canopy-artwork-demo/ribbons.mjs'").replace("ribbonDirection='top'","ribbonDirection='bottom'").replace("ribbonDirection=direction;ribbonPosition=null", "ribbonDirection='bottom';ribbonPosition=null").replace("Curved ribbon added. Choose Along top or Along bottom, then adjust its position.","Ribbon added along the bottom rim. The tournament title stays clear above.");
js=js.replace("b.addEventListener('click',()=>selectArt(choice,b));gallery.append(b)","b.addEventListener('click',()=>{$('demo-show-badge').checked=true;$('badge-size').value='180';badgePosition={x:230,y:270};void selectArt(choice,b);});gallery.append(b)");
js+=`
let demoTier='contender';
async function applyDemoBadge(){if(!$('demo-show-badge').checked){await selectArt({name:'No badge',url:null},null);badgePosition=null;draw();return;}const badge=[...choiceButtons].find(([c])=>c.crownId==='demo:'+demoTier+'Badge');$('badge-size').value='180';badgePosition={x:230,y:270};if(badge)await selectArt(...badge);draw();}
async function applyDemo(tier){demoTier=tier;selectedRibbon=null;ribbonPosition=null;ribbonAlpha=null;$('ribbon-design').value='none';$('edit-ribbon').hidden=tier==='champion';$('demo-ribbon-note').hidden=tier!=='champion';showTools('photo');await access.setTier(tier);for(const b of document.querySelectorAll('[data-demo-tier]'))b.setAttribute('aria-pressed',String(b.dataset.demoTier===tier));const frameId='demo:'+tier+'Frame';$('border-theme').value=frameId;$('border-theme').dispatchEvent(new Event('change'));await applyDemoBadge();}
$('demo-show-badge').addEventListener('change',()=>void applyDemoBadge());for(const b of document.querySelectorAll('[data-demo-tier]'))b.addEventListener('click',()=>void applyDemo(b.dataset.demoTier));void applyDemo('contender');
`;
fs.writeFileSync(out+'/studio.mjs',js);
fs.copyFileSync('scripts/canopy-crown/demo-ribbons.mjs',out+'/ribbons.mjs');
fs.copyFileSync('scripts/canopy-crown/artwork-demo-access.mjs',out+'/access.mjs');
console.log('Built static artwork demo; no authentication or grant APIs.');
