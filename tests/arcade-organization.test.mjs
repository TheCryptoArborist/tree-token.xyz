import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mountArcadeOrganization } from '../scripts/arcade-organization.js';
import { mountSeasonCountdowns } from '../scripts/arcade-season-deadline.js';
import { mountArcadeNavigation } from '../production/arcade-organization-static/runtime/scripts/arcade-navigation-play-share.js';

const { JSDOM } = await import(process.env.ARCADE_TEST_JSDOM
  || new URL('../vendor/arcade-monthly/node_modules/jsdom/lib/api.js', import.meta.url).href);
const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const page = read('../production/arcade-organization-static/index.html');
const baseline = read('../production/arcade-organization-static/baseline.html');
const presentationCSS = [
  '../styles/arcade-navigation-v1.css',
  '../styles/arcade-season-deadline.css',
  '../styles/arcade-organization.css',
].map(read).join('\n');
const routes = new Map([
  ['games', 'growth-games-tab'], ['daily', 'growth-today-tab'],
  ['campaigns', 'growth-campaigns-tab'], ['events', 'growth-events-tab'],
  ['month', 'growth-month-tab'], ['badges', 'growth-badges-tab'],
]);
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function fixture(hash = '', beforeMount) {
  const dom = new JSDOM(page, { url: `https://tree-token.xyz/play/${hash}`, pretendToBeVisual: true });
  const view = dom.window;
  const doc = view.document;
  view.HTMLElement.prototype.scrollIntoView = function () {};
  const style = doc.createElement('style');
  style.textContent = presentationCSS;
  doc.head.append(style);
  beforeMount?.(doc, view);
  mountArcadeNavigation(doc, view);
  const app = mountArcadeOrganization(doc, view);
  return { doc, view, app, close() { app?.destroy(); view.close(); } };
}

function idCounts(doc) {
  const counts = new Map();
  for (const node of doc.querySelectorAll('[id]')) counts.set(node.id, (counts.get(node.id) || 0) + 1);
  return counts;
}

function assertRoute(doc, view, key) {
  assert.equal(doc.getElementById('arcade-daily-growth').dataset.arcadeView, key);
  for (const [candidate, id] of routes) {
    const tab = doc.getElementById(id);
    assert.equal(tab.getAttribute('aria-selected'), String(candidate === key));
    assert.equal(tab.tabIndex, candidate === key ? 0 : -1);
    assert.equal(doc.getElementById(tab.getAttribute('aria-controls')).hidden, candidate !== key);
  }
  const overview = doc.querySelector('.month-progress-summary');
  const monthClock = doc.querySelector('.arcade-month-deadline');
  assert.equal(view.getComputedStyle(overview).display === 'none', key !== 'month');
  assert.equal(view.getComputedStyle(monthClock).display === 'none', key !== 'month');
  assert.equal(doc.getElementById('arcade-featured-event').hidden, key !== 'games');
}

test('the overlay preserves baseline IDs, game/community links and original script tags', async () => {
  const old = new JSDOM(baseline);
  const current = fixture();
  try {
    const before = idCounts(old.window.document);
    const after = idCounts(current.doc);
    for (const [id, count] of before) {
      if (count === 1) assert.equal(after.get(id), 1, `Preserve unique ID ${id}`);
    }
    for (const [id, count] of after) {
      assert.ok(count <= (before.get(id) || 1), `No newly duplicated ID ${id}`);
    }
    const oldLinks = new Set([...old.window.document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')));
    const newLinks = new Set([...current.doc.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')));
    for (const href of oldLinks) assert.ok(newLinks.has(href), `Retain original link ${href}`);
    for (const script of new Set([...baseline.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/g)].map((m) => m[0]))) {
      assert.ok(page.includes(script), 'Original wallet/game/navigation script markup remains present');
    }
    await settle();
  } finally { current.close(); old.window.close(); }
});

test('moving controls preserves their identities, entered values and existing handlers', async () => {
  let saved;
  let changes = 0;
  let submissions = 0;
  const current = fixture('', (doc) => {
    const nodes = [...doc.querySelectorAll('[id]')].filter((node) => node.tagName !== 'SCRIPT');
    const anchors = [...doc.querySelectorAll('a[href]')].map((node) => ({ node, href: node.getAttribute('href') }));
    const vote = doc.getElementById('mission-vote');
    vote.value = 'treeforce89';
    vote.addEventListener('change', () => changes++);
    const quiz = doc.getElementById('campaign-quiz-form');
    quiz.addEventListener('submit', (event) => { event.preventDefault(); submissions++; });
    doc.getElementById('tree-answer-1').value = 'arcade';
    doc.getElementById('tree-answer-2').value = 'attendance';
    doc.getElementById('tree-answer-3').value = 'review';
    doc.getElementById('campaign-share-link').value = 'https://x.com/test/status/123456';
    doc.getElementById('monthly-digest').value = 'saved-payment-digest';
    saved = {
      nodes, anchors, vote, quiz,
      strip: doc.querySelector('.growth-strip'),
      summary: doc.querySelector('.month-progress-summary'),
      community: doc.getElementById('arcade-community-home'),
      featured: doc.getElementById('arcade-featured-event'),
      checkShortcut: doc.getElementById('arcade-checkin-shortcut'),
      monthShortcut: doc.getElementById('guided-view-month'),
      payment: doc.getElementById('monthly-pay'),
    };
  });
  try {
    const { doc, view } = current;
    for (const node of saved.nodes) assert.equal(doc.getElementById(node.id), node, `Reparent original ${node.id}`);
    for (const { node, href } of saved.anchors) {
      assert.ok(node.isConnected, `Retain original anchor ${href}`);
      assert.equal(node.getAttribute('href'), href);
    }
    assert.equal(doc.getElementById('growth-today-panel').firstElementChild, doc.querySelector('.arcade-daily-masthead'));
    assert.equal(saved.strip.parentElement, doc.querySelector('.arcade-daily-masthead'));
    assert.equal(saved.strip.nextElementSibling, doc.getElementById('growth-check-in-task'));
    assert.equal(doc.querySelector('.arcade-daily-work-grid > #growth-quest-details'), doc.getElementById('growth-quest-details'));
    assert.equal(doc.querySelector('.arcade-daily-work-grid > .guided-card #guided-share-score'), doc.getElementById('guided-share-score'));
    assert.equal(doc.getElementById('growth-today-panel').lastElementChild, saved.community);
    assert.equal(doc.querySelector('.month-progress-summary'), saved.summary);
    assert.equal(doc.getElementById('cabinets').nextElementSibling, saved.featured);
    assert.ok(doc.querySelector('#cabinets .floor-heading').contains(saved.checkShortcut));
    assert.ok(doc.querySelector('#cabinets .floor-heading').contains(saved.monthShortcut));
    assert.equal(saved.vote.value, 'treeforce89');
    assert.deepEqual([1, 2, 3].map((n) => doc.getElementById(`tree-answer-${n}`).value), ['arcade', 'attendance', 'review']);
    assert.equal(doc.getElementById('campaign-share-link').value, 'https://x.com/test/status/123456');
    assert.equal(doc.getElementById('monthly-digest').value, 'saved-payment-digest');
    assert.equal(doc.getElementById('monthly-pay'), saved.payment);
    assert.equal(saved.payment.disabled, true);
    assert.match(doc.querySelector('.monthly-recovery > summary').textContent, /20,000 TREE/);
    saved.vote.dispatchEvent(new view.Event('change', { bubbles: true }));
    saved.quiz.dispatchEvent(new view.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(changes, 1);
    assert.equal(submissions, 1);
    await settle();
  } finally { current.close(); }
});

for (const initial of routes.keys()) {
  test(`the existing runtime restores #${initial} and navigates all six tabs`, async () => {
    const current = fixture(`#${initial}`);
    try {
      await settle();
      assertRoute(current.doc, current.view, initial);
      for (const [key, id] of routes) {
        current.doc.getElementById(id).click();
        await settle();
        assert.equal(current.view.location.hash, `#${key}`);
        assertRoute(current.doc, current.view, key);
      }
      const beforeLength = current.view.history.length;
      current.view.history.replaceState(null, '', `#${initial}`);
      current.view.dispatchEvent(new current.view.PopStateEvent('popstate'));
      await settle();
      assertRoute(current.doc, current.view, initial);
      assert.equal(current.view.history.length, beforeLength, 'History restoration does not add an entry');
    } finally { current.close(); }
  });
}

test('keyboard tab navigation and the existing #cabinets alias still work', async () => {
  const current = fixture('#cabinets');
  try {
    const { doc, view } = current;
    await settle();
    assertRoute(doc, view, 'games');
    assert.equal(doc.activeElement, doc.getElementById('cabinets'));
    doc.getElementById('growth-games-tab').dispatchEvent(new view.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    await settle();
    assertRoute(doc, view, 'daily');
    assert.equal(doc.activeElement, doc.getElementById('growth-today-tab'));
    doc.activeElement.dispatchEvent(new view.KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }));
    await settle();
    assertRoute(doc, view, 'badges');
  } finally { current.close(); }
});

test('campaign sections stay separate and quiz/share actions open their destination before scrolling', async () => {
  const current = fixture('#campaigns');
  try {
    const { doc } = current;
    const campaign = doc.getElementById('growth-campaigns-panel');
    const wrappers = [...campaign.querySelectorAll('details[data-campaign-section]')];
    assert.equal(wrappers.length, 3);
    assert.equal(new Set(wrappers.map((node) => node.dataset.campaignSection)).size, 3);
    assert.ok(wrappers.every((node) => !node.open));
    const quiz = doc.getElementById('campaign-quiz-form').closest('details[data-campaign-section]');
    const share = doc.getElementById('guided-campaign-share').closest('details[data-campaign-section]');
    const firstRound = doc.getElementById('quest-first-round').closest('details[data-campaign-section]');
    assert.notEqual(quiz, share);
    assert.notEqual(quiz, firstRound);
    let openedBeforeExistingHandler = false;
    doc.getElementById('campaign-open-quiz').addEventListener('click', () => { openedBeforeExistingHandler = quiz.open; });
    doc.getElementById('campaign-open-quiz').click();
    assert.equal(openedBeforeExistingHandler, true);
    assert.equal(quiz.open, true);
    assert.equal(firstRound.open, false);
    doc.getElementById('guided-open-share').click();
    assert.equal(share.open, true);
    const pilot = campaign.querySelector('.arcade-campaign-pilot');
    assert.match(pilot.textContent, /NO PRIZES/);
    assert.match(pilot.textContent, /do not award prizes, attendance or daily quest credit/);
    assert.ok(pilot.querySelector('a[href="/play/challenge/"]'));
    const feature = campaign.querySelector('.arcade-campaign-feature:not(.arcade-campaign-pilot)');
    assert.match(feature.textContent, /No funded campaign is open yet/);
    assert.match(feature.textContent, /practice scores do not count/i);
    assert.ok(feature.querySelector('a[href="/play/treeforce89/"]'));
    feature.querySelector('a[href="#events"]').click();
    await settle();
    assertRoute(doc, current.view, 'events');
  } finally { current.close(); }
});

test('legacy community visibility writes cannot strand the panels on Games or hide them on Daily', async () => {
  const current = fixture('#daily');
  try {
    const { doc, view } = current;
    const community = doc.getElementById('arcade-community-home');
    const parent = doc.getElementById('growth-today-panel');
    await settle();
    assert.equal(community.parentElement, parent);
    assert.equal(community.hidden, false);
    community.hidden = true; // The preserved guided runtime still performs this on Daily.
    await settle();
    assert.equal(community.hidden, false);
    doc.getElementById('growth-games-tab').click();
    community.hidden = false; // Its Games observer tries to show the legacy home panels.
    await settle();
    assertRoute(doc, view, 'games');
    assert.equal(community.parentElement, parent);
    assert.equal(community.hidden, true);
    doc.getElementById('growth-today-tab').click();
    await settle();
    assert.equal(community.hidden, false);
    assert.equal(parent.hidden, false);
  } finally { current.close(); }
});

test('signed-out visitors can reach Daily from Campaigns, monthly progress and Badge Collection', async () => {
  const current = fixture('#campaigns');
  try {
    const { doc, view } = current;
    doc.getElementById('arcade-daily-growth').dataset.growthState = 'signed-out';
    for (const [route, source] of [
      ['campaigns', 'growth-campaigns-panel'],
      ['month', 'arcade-monthly-panel'],
      ['badges', 'growth-badges-panel'],
    ]) {
      doc.getElementById(routes.get(route)).click();
      await settle();
      const link = doc.getElementById(source).querySelector('a[href="#daily"][data-arcade-route="daily"]');
      assert.ok(link, `${route} has a clear route to the moved sign-in controls`);
      link.click();
      await settle();
      assertRoute(doc, view, 'daily');
      assert.equal(doc.getElementById('growth-connect').closest('[role="tabpanel"]').id, 'growth-today-panel');
    }
    doc.getElementById('campaign-service-status').textContent = 'Sign in above to load your saved campaigns.';
    doc.getElementById('monthly-status').textContent = 'Sign in above to see attendance and verified quest-day progress.';
    await settle();
    for (const id of ['campaign-service-status', 'monthly-status']) {
      assert.match(doc.getElementById(id).textContent, /Open Daily and sign in/);
      assert.doesNotMatch(doc.getElementById(id).textContent, /Sign in above/);
    }
    assert.equal(doc.getElementById('monthly-count').textContent.trim(), '— / 20');
    assert.equal(doc.getElementById('monthly-recovery-controls').hidden, true);
  } finally { current.close(); }
});

test('fresh attendance reduces duplicate confirmations without suppressing stale or actionable check-in controls', () => {
  const current = fixture('#daily');
  try {
    const { doc, view } = current;
    const root = doc.getElementById('arcade-daily-growth');
    const headerButton = doc.getElementById('growth-check-in');
    const rowButton = doc.getElementById('growth-check-in-row');
    const note = doc.getElementById('growth-check-note');
    const notice = doc.getElementById('growth-status');
    headerButton.hidden = rowButton.hidden = false;
    headerButton.disabled = rowButton.disabled = true;
    const notify = (detail) => root.dispatchEvent(new view.CustomEvent('arcade-progress', { detail }));
    const saved = { sessionActive:true, stale:false, busy:null, progress:{ today:{ checkedIn:true } } };

    notify(saved);
    assert.equal(view.getComputedStyle(headerButton).display, 'none');
    assert.equal(view.getComputedStyle(note).display, 'none');
    assert.notEqual(view.getComputedStyle(rowButton).display, 'none');
    assert.notEqual(view.getComputedStyle(notice).display, 'none');
    assert.equal(doc.getElementById('growth-check-in-row'), rowButton);
    assert.equal(rowButton.disabled, true);
    assert.equal(headerButton.hidden, false, 'Presentation does not overwrite the original runtime hidden state');

    for (const detail of [
      { ...saved, stale:true },
      { ...saved, busy:'loading' },
      { ...saved, sessionActive:false },
      { ...saved, progress:{ today:{ checkedIn:false } } },
      { ...saved, progress:null },
    ]) {
      notify(detail);
      assert.notEqual(view.getComputedStyle(headerButton).display, 'none', 'Original check-in control is restored');
      assert.notEqual(view.getComputedStyle(note).display, 'none', 'Original attendance guidance remains available');
      assert.equal(rowButton.disabled, true, 'Presentation never enables an action');
    }
  } finally { current.close(); }
});

test('both DOM countdowns close at the UTC boundary and wait for a real displayed December month', async () => {
  const current = fixture('#month');
  let countdown;
  try {
    const { doc, view } = current;
    mountSeasonCountdowns({ root: doc }).destroy();
    let time = Date.parse('2026-11-30T23:59:59.999Z');
    const callbacks = new Set();
    const timers = {
      setInterval(callback) { callbacks.add(callback); return callback; },
      clearInterval(callback) { callbacks.delete(callback); },
    };
    doc.getElementById('growth-calendar-title').textContent = 'November 2026';
    countdown = mountSeasonCountdowns({ root: doc, now: () => time, timers });
    const cards = [...doc.querySelectorAll('[data-arcade-season-countdown]')];
    assert.equal(cards.length, 2);
    for (const card of cards) {
      assert.equal(card.dataset.countdownState, 'active');
      assert.equal(card.querySelector('time').dateTime, '2026-12-01T00:00:00.000Z');
      assert.equal(card.querySelector('[role="timer"]').getAttribute('aria-live'), 'off');
    }
    time = Date.parse('2026-12-01T00:00:00Z');
    for (const callback of callbacks) callback();
    for (const card of cards) {
      assert.equal(card.dataset.countdownState, 'closed');
      assert.equal(card.querySelector('[role="timer"]').hidden, true);
      assert.equal(card.querySelector('[role="status"]').textContent, 'November earning window closed');
      assert.match(card.textContent, /Earned badges stay in your collection\./);
    }
    time = Date.parse('2026-12-03T12:00:00Z');
    countdown.update();
    assert.ok(cards.every((card) => card.dataset.resolvedSeasonMonth === '2026-11' && card.dataset.countdownState === 'closed'));
    doc.getElementById('growth-calendar-title').textContent = 'December 2026';
    await settle();
    for (const card of cards) {
      assert.equal(card.dataset.resolvedSeasonMonth, '2026-12');
      assert.equal(card.dataset.countdownState, 'active');
      assert.equal(card.querySelector('time').dateTime, '2027-01-01T00:00:00.000Z');
    }
    doc.getElementById('growth-calendar-title').textContent = 'Your month';
    doc.getElementById('arcade-daily-growth').dispatchEvent(new view.CustomEvent('arcade-progress', { detail: { progress: { monthKey: '2026-12' } } }));
    assert.ok(cards.every((card) => card.dataset.resolvedSeasonMonth === '2026-12'));
    countdown.destroy();
    assert.equal(callbacks.size, 0);
    doc.getElementById('growth-calendar-title').textContent = 'November 2026';
    await settle();
    assert.ok(cards.every((card) => card.dataset.resolvedSeasonMonth === '2026-12'), 'Destroyed observer no longer changes the DOM');
  } finally { countdown?.destroy(); current.close(); }
});

test('mounting twice does not duplicate controls, links, details or countdowns', async () => {
  const current = fixture();
  try {
    const before = idCounts(current.doc);
    const anchors = current.doc.querySelectorAll('a').length;
    assert.equal(mountArcadeOrganization(current.doc, current.view), current.app);
    assert.deepEqual(idCounts(current.doc), before);
    assert.equal(current.doc.querySelectorAll('a').length, anchors);
    assert.equal(current.doc.querySelectorAll('details[data-campaign-section]').length, 3);
    assert.equal(current.doc.querySelectorAll('[data-arcade-season-countdown]').length, 2);
    await settle();
  } finally { current.close(); }
});

test('a signed-out December collection has a December countdown while an explicit November calendar stays closed', async () => {
  const current = fixture('#badges', (doc) => {
    doc.getElementById('growth-calendar-title').textContent = 'Your month';
    doc.getElementById('seasonal-current-title').textContent = 'December · Christmas Guardians';
  });
  let countdown;
  try {
    const { doc } = current;
    mountSeasonCountdowns({ root: doc }).destroy();
    countdown = mountSeasonCountdowns({
      root: doc,
      now: () => Date.parse('2026-12-03T12:00:00Z'),
      timers: { setInterval() { return 1; }, clearInterval() {} },
    });
    const cards = [...doc.querySelectorAll('[data-arcade-season-countdown]')];
    assert.ok(cards.every((card) => card.dataset.resolvedSeasonMonth === '2026-12' && card.dataset.countdownState === 'active'));
    doc.getElementById('growth-calendar-title').textContent = 'November 2026';
    await settle();
    assert.ok(cards.every((card) => card.dataset.resolvedSeasonMonth === '2026-11' && card.dataset.countdownState === 'closed'));
    doc.getElementById('growth-calendar-title').textContent = 'Your month';
    doc.getElementById('seasonal-current-title').textContent = 'November · Autumn Guardians';
    await settle();
    assert.ok(cards.every((card) => card.dataset.resolvedSeasonMonth === '2026-11' && card.dataset.countdownState === 'closed'));
    doc.getElementById('seasonal-current-title').textContent = 'December · Christmas Guardians';
    await settle();
    assert.ok(cards.every((card) => card.dataset.resolvedSeasonMonth === '2026-12' && card.dataset.countdownState === 'active'));
  } finally { countdown?.destroy(); current.close(); }
});


test('Campaigns prioritizes TREE Force and Canopy Defense; the six-game rotation and optional pilot are collapsed',async()=>{
  const current=fixture('#campaigns');
  try {
    const panel=current.doc.getElementById('growth-campaigns-panel');
    const spot=panel.querySelector('.arcade-campaign-spotlight'),next=panel.querySelector('.arcade-campaign-next'),rot=panel.querySelector('.arcade-campaign-rotation'),pilot=panel.querySelector('.arcade-campaign-technical');
    assert.ok(spot && next && rot && pilot);
    assert.ok(spot.compareDocumentPosition(next) & current.view.Node.DOCUMENT_POSITION_FOLLOWING);
    assert.ok(next.compareDocumentPosition(rot) & current.view.Node.DOCUMENT_POSITION_FOLLOWING);
    assert.ok(rot.compareDocumentPosition(pilot) & current.view.Node.DOCUMENT_POSITION_FOLLOWING);
    assert.equal(rot.open,false);assert.equal(pilot.open,false);
    assert.deepEqual([...rot.querySelectorAll('li a')].map(a=>a.textContent),['TREE FORCE ’89','CANOPY DEFENSE','CANOPY BREAKER','GARDEN BOT','PVP BATTLE','ARBORIST TRIALS']);
    assert.ok(spot.querySelector('a[href="/play/treeforce89/"]'));
    assert.ok(next.querySelector('a[href="/play/canopy-defense/"]'));
    assert.ok(pilot.querySelector('a[href="/play/challenge/"]'));
    assert.match(spot.textContent,/No funded campaign is open yet/);
    rot.querySelector('summary').click();assert.equal(rot.open,true);
    await settle();
  }finally{current.close();}
});


test('Daily only suppresses routine saved-attendance refresh, preserving warnings and new notices', async () => {
  const current = fixture('#daily');
  try {
    const {doc,view}=current;
    const panel=doc.getElementById('growth-today-panel');
    const status=doc.getElementById('growth-status');
    assert.ok(panel.contains(status));
    panel.setAttribute('data-arcade-checkin-saved','');
    status.className='growth-status is-info';
    status.textContent='Attendance and Passport progress refreshed. Saved-run tracking checks all four games separately.';
    await settle();
    assert.equal(status.hasAttribute('data-arcade-routine-refresh'),true);
    assert.equal(view.getComputedStyle(status).display,'none');
    status.textContent='Important: saved runs are still being reviewed.';
    await settle();
    assert.equal(status.hasAttribute('data-arcade-routine-refresh'),false);
    assert.notEqual(view.getComputedStyle(status).display,'none');
    status.className='growth-status is-error';
    status.textContent='Connection lost. Retry to refresh.';
    await settle();
    assert.notEqual(view.getComputedStyle(status).display,'none');
    status.className='growth-status is-info';
    status.textContent='Attendance and Passport progress refreshed. Saved-run tracking checks all four games separately.';
    panel.removeAttribute('data-arcade-checkin-saved');
    await settle();
    assert.notEqual(view.getComputedStyle(status).display,'none');
    assert.ok(doc.getElementById('growth-check-in-row'));
    assert.ok(doc.getElementById('growth-task-auth'));
    assert.ok(doc.getElementById('growth-quest-details'));
  }finally{current.close();}
});


test('Daily dashboard reuses check-in, game, share and wallet controls without replacing nodes',async()=>{
  const ids=['growth-check-in-task','growth-check-in-row','growth-task-auth','growth-quest-details',
    'growth-play','growth-refresh','guided-share-score','completed-runs-status',
    'completed-runs-refresh','result-share-state','result-share-controls','mission-score-proof',
    'growth-passport','growth-wallet-state','growth-sign-out'];
  const kept=new Map();
  const current=fixture('#daily',doc=>ids.forEach(id=>kept.set(id,doc.getElementById(id))));
  try {
    const p=current.doc.getElementById('growth-today-panel');
    const mast=p.querySelector(':scope > .arcade-daily-masthead');
    const work=p.querySelector('#arcade-daily-participation > .arcade-daily-work-grid');
    assert.ok(mast&&work);
    assert.deepEqual([...mast.children].map(n=>n.id||n.className),['growth-strip','growth-check-in-task']);
    assert.deepEqual([...work.children].map(n=>n.id||n.className),['growth-quest-details','guided-card']);
    for(const [id,node] of kept)assert.equal(current.doc.getElementById(id),node,'Preserve '+id);
    const share=current.doc.getElementById('completed-runs-refresh');
    let clicked=0;
    share.addEventListener('click',()=>clicked++);
    share.disabled=false;share.click();
    assert.equal(clicked,1);
    for(const key of routes.keys()){
      current.doc.getElementById(routes.get(key)).click();await settle();
      assertRoute(current.doc,current.view,key);
    }
    assert.equal(p.lastElementChild,current.doc.getElementById('arcade-community-home'));
  }finally{current.close();}
});

test('Badge Collection reflects the signed-in Arcade wallet and clears on sign-out', async () => {
  const current = fixture('#badges');
  const wallet = '0x' + 'a'.repeat(64);
  const saved = global.fetch;
  try {
    global.fetch = async url => {
      assert.equal(new URL(url, 'https://tree-token.xyz').searchParams.get('wallet'), wallet);
      return Response.json({ wallet, best: 100 });
    };
    const root = current.doc.querySelector('#arcade-daily-growth');
    const update = detail => root.dispatchEvent(new current.view.CustomEvent('arcade-progress', { detail }));
    update({ sessionActive:true, progress:{wallet} });
    await settle();
    const earned = () => [...root.querySelectorAll('#growth-badges-panel .earned strong')].map(el => el.textContent);
    assert.deepEqual(earned(), ['Starting Blocks','Grove Sprinter']);
    update({ sessionActive:false });
    assert.deepEqual(earned(), []);
  } finally { global.fetch = saved; current.close(); }
});
