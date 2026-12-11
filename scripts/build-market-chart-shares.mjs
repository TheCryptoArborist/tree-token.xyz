import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { shareCharts } from '../market-insights/chart-share-catalog.mjs';

const check = process.argv.includes('--check');
const esc = text => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const metadata = chart => {
  const title = esc(chart.title + ' | TREE Market Insights');
  const description = esc(chart.description);
  const link = esc(chart.chart);
  const image = esc(chart.imageUrl);
  const alt = esc('TREE Market Insights · ' + chart.title);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#071820">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${chart.url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="TREE Market Insights">
<meta property="og:url" content="${chart.url}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${alt}">
<style>
body{margin:0;background:#071820;color:#effcf7;font:16px system-ui}
main{max-width:550px;margin:5vh auto;padding:16px}
img{width:100%;height:auto;border-radius:12px}
a{color:#7de7b7}
</style>
</head>
<body>
<main>
<img src="${chart.image}" width="1200" height="630" alt="${alt}">
<h1>${esc(chart.title)}</h1>
<p>${description}</p>
<a id="open-chart" href="${link}">Open chart in TREE Market Insights</a>
</main>
<script>window.location.replace(document.getElementById('open-chart').href);</script>
</body>
</html>
`;
};

if (!check) await mkdir(new URL('../market-insights/share/', import.meta.url), { recursive: true });
for (const chart of shareCharts) {
  const htmlFile = new URL('..' + chart.landing, import.meta.url);
  if (check) {
    assert.equal(await readFile(htmlFile, 'utf8'), metadata(chart), 'Stale share metadata: ' + chart.landing);
    const jpeg = await readFile(new URL('..' + chart.image, import.meta.url));
    assert(jpeg.length > 5000 && jpeg.length < 300000 && jpeg[0] === 255 && jpeg[1] === 216, 'Invalid share image: ' + chart.image);
  } else await writeFile(htmlFile, metadata(chart));
}

if (!check) {
  const imageBuild = spawnSync('python3', ['scripts/render-market-chart-shares.py'], { input: JSON.stringify(shareCharts), encoding: 'utf8', stdio: ['pipe', 'inherit', 'inherit'] });
  if (imageBuild.error) throw imageBuild.error;
  assert.equal(imageBuild.status, 0, 'Could not build the chart social images');
}
console.log((check ? 'Verified ' : 'Built ') + shareCharts.length + ' TREE chart share pages and previews.');
