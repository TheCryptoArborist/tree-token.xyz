import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { buildV2BothMainHTML, V2_ADD_WORKSPACE_ENTRY } from '../scripts/tree-earn-v2-add-html.mjs';
import { sectionSpan } from '../scripts/tree-earn-main-html.mjs';

const original = fs.readFileSync(new URL('../production/earn-v2-add-static/index.html', import.meta.url), 'utf8');
const hash = value => crypto.createHash('sha1').update(value).digest('hex');

test('paired deposit starts from the exact published main document and preserves unrelated native sections', () => {
  assert.equal(hash(original), 'e4755d6440a580e7a07bde7e059d17492e4f6589');
  const result = buildV2BothMainHTML(original);
  for (const id of ['swap', 'limit', 'v3', 'victory', 'stats', 'removed', 'leaderboard', 'documents']) {
    assert.equal(sectionSpan(result, id).html, sectionSpan(original, id).html, `${id} stays byte-identical`);
  }
  const inline = html => [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].filter(m => !/\bsrc=/.test(m[0].slice(0, m[0].indexOf('>')))).map(m => m[0]);
  assert.deepEqual(inline(result), inline(original));
});

test('paired deposit retains existing IDs and every original transaction entry once', () => {
  const result = buildV2BothMainHTML(original);
  const ids = html => [...html.matchAll(/\bid="([^"\s]+)"/g)].map(m => m[1]);
  assert.deepEqual(ids(result), ids(original));
  const entries = html => [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g)].map(m => m[1]);
  const expected = entries(original).map(src => src === '/dapp/earn-main/workspace.js' ? V2_ADD_WORKSPACE_ENTRY : src);
  assert.deepEqual(entries(result), [...expected, '/dapp/earn-v2-add.js']);
  assert.equal((result.match(/href="\/dapp\/earn-v2-add\.css"/g) || []).length, 1);
  assert.ok(result.includes('id="earnZapAmount"'));
  assert.ok(result.includes('id="earnZapAction"'));
  assert.ok(result.includes('Deposit both tokens directly'));
});

test('paired deposit rejects repeated integration, missing controls and ambiguous module entries', () => {
  const result = buildV2BothMainHTML(original);
  assert.throws(() => buildV2BothMainHTML(result), /already exist/);
  assert.throws(() => buildV2BothMainHTML(original.replace('id="earnV2ZapPanel"', 'id="missingPanel"')), /native V2/);
  assert.throws(() => buildV2BothMainHTML(original + '<script src="/dapp/earn-main/workspace.js"></script>'), /canonical Earn/);
  assert.throws(() => buildV2BothMainHTML(original.replace('</head>', '')), /head closing/);
});
