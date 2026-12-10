import assert from 'node:assert/strict';
export function addHomepageHoliday(html){
 assert(!html.includes('/scripts/homepage-holiday.mjs'),'Holiday overlay already installed');
 assert(html.includes('</head>')&&html.includes('</body>'),'Homepage anchors missing');
 return html.replace('</head>','<link rel="stylesheet" href="/styles/homepage-holiday.css"></head>').replace('</body>','<script type="module" src="/scripts/homepage-holiday.mjs"></script></body>');
}
