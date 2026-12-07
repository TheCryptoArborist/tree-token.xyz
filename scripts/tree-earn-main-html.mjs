// Pure, fail-closed promotion of the reviewed Earn workspace into the current
// full dApp. The caller binds both inputs to the captured published inventory.
import assert from 'node:assert/strict';

export const EARN_MAIN_ASSETS = Object.freeze([
  '/dapp/earn-main/workspace.js',
  '/dapp/earn-main/workspace.css',
  '/dapp/earn-main/panel-router.js',
]);

export const EARN_MAIN_ENTRY_REPLACEMENTS = Object.freeze({
  'panel-router.js?v=20260826-1': '/dapp/earn-main/panel-router.js',
  'victory-center.js?v=20260828-1': '/dapp/earn-preview/native/victory-center.js',
  'v3-workspace.js?v=20260913-zap1': '/dapp/earn-preview/native/v3-workspace.js',
  'v3-transactions.js?v=20260913-paired1': '/dapp/earn-preview/native/v3-transactions.js',
});

export function sectionSpan(html, id) {
  assert(typeof html === 'string' && /^[A-Za-z][\w-]*$/.test(id));
  const matches = [...html.matchAll(new RegExp(`<section\\b[^>]*\\bid="${id}"[^>]*>`, 'g'))];
  assert.equal(matches.length, 1, `Expected exactly one section: ${id}`);
  const start = matches[0].index;
  const tags = /<\/?section\b[^>]*>/g;
  tags.lastIndex = start;
  let depth = 0;
  for (let tag = tags.exec(html); tag; tag = tags.exec(html)) {
    depth += tag[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return { start, end: tags.lastIndex, html: html.slice(start, tags.lastIndex) };
  }
  throw new Error(`Unclosed section: ${id}`);
}

function replaceOnce(html, before, after, label) {
  assert.equal(html.split(before).length, 2, `Expected one ${label}`);
  return html.replace(before, after);
}

export function buildEarnMainHTML(currentHtml, approvedPreviewHtml) {
  assert(typeof currentHtml === 'string' && typeof approvedPreviewHtml === 'string');
  assert(!currentHtml.includes('id="earnWorkspace"'), 'Main workspace already exists; capture a new release scope.');
  assert(!currentHtml.includes('/dapp/earn-main/'), 'Canonical Earn entries already exist.');
  let workspace = sectionSpan(approvedPreviewHtml, 'earnWorkspace').html;
  workspace = replaceOnce(workspace,
    '<div class="earn-preview-note"><span>Workspace preview</span><a href="/dapp/#earn">Open current Earn ↗</a></div>',
    '', 'review-only note');
  workspace = replaceOnce(workspace,
    '<section id="earnWorkspace" aria-labelledby="earnWorkspaceTitle">',
    '<section id="earnWorkspace" class="app-panel" aria-labelledby="earnWorkspaceTitle" hidden>', 'workspace root');
  for (const id of ['earn', 'v3', 'victory']) {
    const native = sectionSpan(workspace, id).html;
    assert(!/^<section[^>]*\bhidden\b/.test(native), `Native ${id} must be available within the workspace.`);
  }
  const spans = ['earn', 'v3', 'victory'].map(id => ({ id, ...sectionSpan(currentHtml, id) }));
  let html = currentHtml;
  for (const span of spans.sort((a, b) => b.start - a.start)) {
    html = html.slice(0, span.start) + (span.id === 'earn' ? workspace : '') + html.slice(span.end);
  }
  for (const [from, to] of Object.entries(EARN_MAIN_ENTRY_REPLACEMENTS)) {
    html = replaceOnce(html, `src="${from}"`, `src="${to}"`, `entry ${from}`);
  }
  html = replaceOnce(html, '<body>', '<body class="earn-main" data-earn-view="positions" data-earn-category="all" data-earn-wallet="disconnected">', 'body');
  html = replaceOnce(html, '</head>', '<link rel="stylesheet" href="/dapp/earn-main/workspace.css">\n</head>', 'head closing tag');
  html = replaceOnce(html, '</body>', '<script type="module" src="/dapp/earn-preview/native/earn-v2-exit.js"></script>\n<script type="module" src="/dapp/earn-main/workspace.js"></script>\n</body>', 'body closing tag');
  return html;
}
