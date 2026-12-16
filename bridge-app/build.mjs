import {build} from 'esbuild'
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises'
const shared='../production/tree-community-static/community/'
const page=await readFile(shared+'index.html','utf8')
const template=await readFile('src/index.html','utf8')
const out='dist/bridge/'
await mkdir(out,{recursive:true})
for(const tag of ['community','assets'])await mkdir('dist/'+tag,{recursive:true})
await copyFile(shared+'brand.css','dist/community/brand.css')
await copyFile('../assets/tree-token-logo-official.webp','dist/assets/tree-token-logo-official.webp')
const fragment=tag=>{
  const html=page.match(new RegExp('<'+tag+'[ >][\\s\\S]*?</'+tag+'>'))?.[0]
  if(!html || /<script/i.test(html))throw Error('Check Community '+tag+' before building')
  return html
}
await writeFile(out+'index.html',template.replace('<!--header-->',()=>fragment('header')).replace('<!--footer-->',()=>fragment('footer')))
await copyFile('src/bridge.css',out+'bridge.css')
await copyFile('MAYAN-LICENSE.txt',out+'MAYAN-LICENSE.txt')
await build({entryPoints:['src/app.js'],outfile:out+'bridge.js',bundle:true,loader:{'.html':'text','.png':'dataurl'},platform:'browser',target:'es2022',minify:true,legalComments:'linked'})
