// Local build artifact only; no deployment or wallet SDK changes.
import fs from 'node:fs';
const html=fs.readFileSync('production/canopy-crown-preview/index.html','utf8').replace('<head>','<head>\n<meta name="crown-auth" content="arcade">');
if(!html.includes('name="crown-auth"'))throw Error('Review HTML anchor missing');
fs.mkdirSync('release/canopy-wallet-review',{recursive:true});
fs.writeFileSync('release/canopy-wallet-review/index.html',html);
console.log('Prepared wallet session review entry; requires same-origin Arcade assets and authenticated backend.');
