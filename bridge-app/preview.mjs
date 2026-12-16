// Produce a review-only dashboard copy. Never write into a live inventory.
import {readFile,writeFile} from 'node:fs/promises'
const dashboard=await readFile('../production/tree-community-static/community/index.html','utf8')
const anchor='<div class="dashLinks">'
if(dashboard.split(anchor).length!==2)throw Error('Recheck dashboard placement against the latest Community markup')
const html=dashboard.replace(anchor,anchor+'<a href="/bridge/">Get SUI</a>')
await writeFile('dist/community/index.html',html)
