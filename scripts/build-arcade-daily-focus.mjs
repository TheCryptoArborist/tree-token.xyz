// Apply to the current live play/index.html only. Never publish the archived root snapshot.
import {readFile,writeFile} from 'node:fs/promises';
const [input,output]=process.argv.slice(2);
const html=await readFile(input,'utf8');
if (!html.includes('id="growth-today-panel"') || !html.includes('id="result-share-controls"') ||
    html.includes('daily-focus') || !html.includes('</head>') || !html.includes('</body>'))
  throw Error('Expected the redesigned Arcade page without the Daily overlay');
const css=await readFile(new URL('../styles/arcade-daily-focus.css',import.meta.url),'utf8');
const js=await readFile(new URL('./arcade-daily-focus.mjs',import.meta.url),'utf8');
await writeFile(output,html.replace('</head>',()=>'<style id="daily-focus">'+css+'</style></head>')
  .replace('</body>',()=>'<script type="module">'+js+'</script></body>'));
