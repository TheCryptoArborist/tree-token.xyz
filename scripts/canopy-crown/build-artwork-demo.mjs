import fs from 'node:fs';
import './build-profile-preview.mjs';
const out='production/canopy-artwork-demo';fs.mkdirSync(out,{recursive:true});
let html=fs.readFileSync('production/canopy-profile-review/index.html','utf8');
html=html.replace('/canopy-profile-review/studio.mjs','/canopy-artwork-demo/studio.mjs').replace('Tree Profile Studio · Tree Arcade','Canopy Crown Artwork Demo').replace('Canopy Crown integration preview · no rewards issued', 'Artwork demo only · No wallet connection · No rewards granted').replace('<h1>Tree Profile Studio</h1>','<h1>Try your Crown look.</h1>');
html=html.replace('</head>',`<style>.studio-access,.studio-site-header,#art-gallery>.art-category:not(#studio-crown-rewards){display:none!important}.demo-picker{padding:20px;border:1px solid #cabd69;border-radius:14px;background:#183e30;margin:16px 0}.demo-picker button[aria-pressed="true"]{outline:3px solid #fff1a0}.demo-picker p{margin:8px 0}main{padding-top:24px!important}</style></head>`);
html=html.replace('<div class="studio-layout">',`<section class="demo-picker" aria-label="Preview reward artwork"><h2>Choose a look</h2><p>Try the approved artwork with your photo. Downloads are previews, not proof of a tournament award.</p><div class="inline"><button type="button" data-demo-tier="contender" aria-pressed="true">Preview Contender</button><button type="button" data-demo-tier="champion" aria-pressed="false">Preview Champion</button></div></section><div class="studio-layout">`);
html=html.replace('Your photo. Your border. Your Tree.','Compare the Contender and Champion designs.');
// The demo never loads the wallet/navigation bridge or touches shared sessions.
html=html.replace('<script defer src="/scripts/profile-site-nav.js"></script>','');
fs.writeFileSync(out+'/index.html',html);
let js=fs.readFileSync('production/canopy-profile-review/studio.mjs','utf8').replace("'/scripts/canopy-crown/profile-studio-access.mjs'","'/canopy-artwork-demo/access.mjs'").replace("small.textContent='Earned'","small.textContent='Artwork preview'").replace("?'tree-profile-frame.png':'tree-profile-picture.png'","?'canopy-artwork-demo-frame.png':'canopy-artwork-demo-picture.png'");
js+=`\nasync function applyDemo(tier){await access.setTier(tier);for(const b of document.querySelectorAll('[data-demo-tier]'))b.setAttribute('aria-pressed',String(b.dataset.demoTier===tier));const frameId='demo:'+tier+'Frame';$('border-theme').value=frameId;$('border-theme').dispatchEvent(new Event('change'));const badge=[...choiceButtons].find(([c])=>c.crownId==='demo:'+tier+'Badge');if(badge)await selectArt(...badge);}\nfor(const b of document.querySelectorAll('[data-demo-tier]'))b.addEventListener('click',()=>void applyDemo(b.dataset.demoTier));void applyDemo('contender');\n`;
fs.writeFileSync(out+'/studio.mjs',js);
fs.copyFileSync('scripts/canopy-crown/artwork-demo-access.mjs',out+'/access.mjs');
console.log('Built static artwork demo; no authentication or grant APIs.');
