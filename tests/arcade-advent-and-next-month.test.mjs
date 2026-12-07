import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { nextMonthUnlock, mountNextMonthUnlocks } from '../scripts/arcade-next-month-unlocks.js';
import { ADVENT_MONTH, ADVENT_DAYS, ADVENT_ILLUSTRATED_DAYS, adventTreeImage, ADVENT_SHORT_NAMES, adventDayStatus, adventTreeSVG, mountAdventGrove } from '../scripts/arcade-advent-grove.js';
import { createAdventPreviewSnapshot, mountAdventPreview } from '../scripts/arcade-advent-preview.js';

const { JSDOM } = await import(process.env.ARCADE_TEST_JSDOM || new URL('../vendor/arcade-monthly/node_modules/jsdom/lib/api.js', import.meta.url).href);
const A='0x'+'a'.repeat(64), B='0x'+'b'.repeat(64);
const snapshot=(wallet=A, checkedDates=['2026-12-01','2026-12-02','2026-12-05'], recoveredDates=['2026-12-05'])=>({
  wallet, monthKey:ADVENT_MONTH, dateKey:'2026-12-06', checkedDates, recoveredDates,
  missedDates:['2026-12-03','2026-12-04'], streak:1, checkedInDays:checkedDates.length
});
test('next December unlock uses UTC midnight and the configured Christmas Guardians collection',()=>{
 const t=nextMonthUnlock(Date.parse('2026-11-30T23:59:59Z'));
 assert.equal(t.key,'2026-12');assert.equal(t.iso,'2026-12-01T00:00:00.000Z');
 assert.equal(t.remaining,1);assert.equal(t.collectionTitle,'December · Christmas Guardians');
 assert.equal(t.collectionConfigured,true);
});
test('January rollover never promises a January badge collection that has not been configured',()=>{
 const t=nextMonthUnlock(Date.parse('2026-12-31T23:59:59Z'));
 assert.equal(t.key,'2027-01');assert.equal(t.remaining,1);
 assert.equal(t.collectionConfigured,false);assert.equal(t.collectionTitle,null);
});
test('advent uses 31 named Christmas illustrations and no generic branch placeholders',()=>{
 assert.equal(ADVENT_DAYS.length,31);
 assert.equal(new Set(ADVENT_DAYS).size,31);
 assert.match(adventTreeSVG(25),/Tree Hero Christmas Tree/);
 assert.match(adventTreeSVG(5),/Golden Bells/);
 assert.equal(adventTreeImage(0),null);assert.equal(adventTreeImage(32),null);assert.equal(adventTreeImage('5'),null);
});
test('saved, restored, missed, current, future, and unvisited status derives from wallet attendance',()=>{
 const p=snapshot();
 assert.equal(adventDayStatus(1,p),'saved');
 assert.equal(adventDayStatus(5,p),'recovered');
 assert.equal(adventDayStatus(3,p),'missed');
 assert.equal(adventDayStatus(6,p),'today');
 assert.equal(adventDayStatus(7,p),'future');
 assert.equal(adventDayStatus(1,p,false),'future');
 assert.equal(adventDayStatus(1,{...p,monthKey:'2026-11'}),'future');
});
test('advent calendar never shows the word Recovered on tiles and restores detail only after click',()=>{
 const dom=new JSDOM('<div id="arcade-daily-growth"><section class="arcade-attendance-forest"><div class="forest-landscape"></div></section></div>',{url:'https://tree-token.xyz/play/'});
 const doc=dom.window.document,card=doc.querySelector('.arcade-attendance-forest');
 const widget=mountAdventGrove({card,doc});
 widget.update(snapshot(),{wallet:A,fresh:true});
 const tile=doc.querySelector('[data-advent-day="5"]');
 assert.equal(tile.dataset.adventStatus,'recovered');
 assert.doesNotMatch(tile.textContent,/Recovered|Restored/i);
 assert.match(tile.getAttribute('aria-label'),/restored/);
 tile.click();
 assert.match(doc.querySelector('[data-advent-detail]').textContent,/December 5 check-in restored/);
 widget.update(snapshot(B,['2026-12-01'],[]),{wallet:B,fresh:true});
 assert.equal(doc.querySelector('[data-advent-day="5"]').disabled,true);
 widget.update(null,{wallet:null,fresh:false});
 assert.equal(doc.querySelector('#arcade-advent-grove').hidden,true);
 widget.destroy();dom.window.close();
});
test('one launch countdown renders on each tab and distinguishes unscheduled badges at rollover',()=>{
 const dom=new JSDOM('<section id="growth-today-panel"><div id="arcade-attendance-forest"></div></section><section id="growth-month-panel"></section><section id="growth-badges-panel"></section>');
 const doc=dom.window.document;
 let current=Date.parse('2026-11-22T12:00:00Z'),callback,removed=false;
 const widget=mountNextMonthUnlocks({root:doc,now:()=>current,timers:{setInterval(fn){callback=fn;return 11;},clearInterval(n){assert.equal(n,11);removed=true;}}});
 assert.equal(doc.querySelectorAll('[data-arcade-next-unlock]').length,3);
 for(const type of ['daily','monthly','badges']){
  const card=doc.querySelector('[data-arcade-next-unlock="'+type+'"]');
  assert.equal(card.querySelectorAll('[role="timer"]').length,1);
  const timer=card.querySelector('[role="timer"]');
  assert.equal(doc.getElementById(timer.getAttribute('aria-labelledby')),card.querySelector('[data-unlock-label]'));
  assert.equal(timer.getAttribute('aria-live'),'off');
  assert.equal(timer.textContent,'8d 12h 00m 00s');
  assert.equal(card.querySelector('[data-unlock-label]').textContent,'December launches in');
  assert.match(card.querySelector('[data-unlock-description]').textContent,/Advent Grove and Christmas Guardians badges/);
  assert.match(card.querySelector('[data-unlock-date]').textContent,/Starts December 1, 2026 · 00:00 UTC/);
 }
 current+=1000;callback();
 assert.equal(doc.querySelector('[data-unlock-calendar]').textContent,'8d 11h 59m 59s');
 current=Date.parse('2026-12-01T00:00:00Z');callback();
 assert.equal(doc.querySelector('[data-unlock-label]').textContent,'January calendar opens in');
 assert.equal(doc.querySelector('[data-unlock-calendar]').textContent,'31d 00h 00m 00s');
 assert.match(doc.querySelector('[data-unlock-description]').textContent,/Next badge collection not announced/);
 assert.doesNotMatch(doc.querySelector('[data-unlock-description]').textContent,/Advent|Christmas/);
 assert.match(doc.querySelector('[data-unlock-date]').textContent,/No badge release date/);
 widget.destroy();assert.equal(removed,true);
 assert.equal(doc.querySelectorAll('[data-arcade-next-unlock]').length,0);
 dom.window.close();
});

test('every dated illustration uses its own finished Christmas asset with an accessible name',()=>{
 assert.deepEqual(ADVENT_ILLUSTRATED_DAYS,Array.from({length:31},(_,i)=>i+1));
 for(const day of ADVENT_ILLUSTRATED_DAYS){
  const dom=new JSDOM(adventTreeSVG(day,true));
  const svg=dom.window.document.querySelector('svg');
  assert.equal(svg.dataset.adventIllustration,String(day));
  const imageURL=new URL(svg.querySelector('image').getAttribute('href'),'https://tree-token.xyz');
  assert.equal(imageURL.pathname,'/.netlify/images');
  assert.equal(imageURL.searchParams.get('url'),'/assets/arcade-seasonal/christmas-2026/day-'+String(day).padStart(2,'0')+'.png');
  assert.equal(imageURL.searchParams.get('w'),'768');
  assert.equal(imageURL.searchParams.get('fit'),'contain');
  assert.equal(svg.getAttribute('aria-label'),ADVENT_DAYS[day-1]);
  assert.ok(svg.getAttribute('viewBox').split(' ').every(value=>Number.isFinite(Number(value))));
  dom.window.close();
 }
 assert.equal(new Set(ADVENT_ILLUSTRATED_DAYS.map(day=>adventTreeImage(day))).size,31);
});

test('wallet mismatch hides and clears prior earned artwork before showing another account',()=>{
 const dom=new JSDOM('<section class="arcade-attendance-forest"><div class="forest-landscape"></div></section>');
 const doc=dom.window.document,widget=mountAdventGrove({card:doc.querySelector('section')});
 widget.update(snapshot(),{wallet:A,fresh:true});
 assert.equal(doc.querySelectorAll('[data-advent-day]').length,31);
 widget.update(snapshot(),{wallet:B,fresh:true});
 assert.equal(doc.querySelector('#arcade-advent-grove').hidden,true);
 assert.equal(doc.querySelector('[data-advent-detail]').textContent,'');
 assert.equal(doc.querySelectorAll('[data-advent-day]').length,0);
 widget.update(snapshot(B,['2026-12-01'],[]),{wallet:B,fresh:false});
 assert.equal(doc.querySelector('#arcade-advent-grove').hidden,false);
 assert.match(doc.querySelector('.advent-freshness').textContent,/last saved attendance/);
 assert.equal(doc.querySelector('[data-advent-day="5"]').disabled,true);
 widget.destroy();dom.window.close();
});

test('selecting an earned date preserves keyboard focus and a new recovery selects its exact date',()=>{
 const dom=new JSDOM('<section class="arcade-attendance-forest"><div class="forest-landscape"></div></section>',{pretendToBeVisual:true});
 const doc=dom.window.document,widget=mountAdventGrove({card:doc.querySelector('section')});
 const before=snapshot(A,['2026-12-01','2026-12-05'],[]);
 widget.update(before,{wallet:A,fresh:true});
 const first=doc.querySelector('[data-advent-day="1"]');first.focus();first.click();
 assert.equal(doc.activeElement.dataset.adventDay,'1');
 assert.equal(doc.querySelector('[data-advent-day="1"]').getAttribute('aria-pressed'),'true');
 const after=snapshot(A,['2026-12-01','2026-12-03','2026-12-05'],['2026-12-03']);
 after.missedDates=['2026-12-04'];
 widget.update(after,{wallet:A,fresh:true});
 assert.equal(doc.querySelector('[data-advent-day="3"]').getAttribute('aria-pressed'),'true');
 assert.equal(doc.querySelector('[data-advent-detail] [data-advent-illustration]').dataset.adventIllustration,'3');
 assert.match(doc.querySelector('[data-advent-detail]').textContent,/December 3 check-in restored/);
 assert.equal(doc.activeElement.dataset.adventDay,'1');
 widget.destroy();dom.window.close();
});

test('sample recovery restores one exact date without inventing a connected streak',()=>{
 const initial=createAdventPreviewSnapshot();
 assert.deepEqual(initial.checkedDates,['2026-12-01','2026-12-10']);
 assert.equal(initial.streak,0);
 const recovered=createAdventPreviewSnapshot({recovered:true});
 assert.deepEqual(recovered.recoveredDates,['2026-12-03']);
 assert.equal(recovered.checkedInDays,3);assert.equal(recovered.streak,0);
 const both=createAdventPreviewSnapshot({recovered:true,revealed:true});
 assert.equal(both.checkedInDays,4);assert.equal(both.streak,1);
 assert.equal(both.missedDates.includes('2026-12-24'),true);
 assert.equal(adventDayStatus(26,both),'future');
});

test('standalone preview reveals, recovers and resets sample progress without an API request',async()=>{
 const html=await readFile(new URL('../play/advent-preview/index.html',import.meta.url),'utf8');
 const dom=new JSDOM(html,{url:'https://tree-token.xyz/play/advent-preview/',pretendToBeVisual:true});
 const doc=dom.window.document;let requests=0;
 dom.window.fetch=()=>{requests++;throw new Error('Preview must not request wallet or attendance data');};
 const widget=mountAdventPreview({doc});
 assert.ok(widget);assert.equal(doc.querySelectorAll('[data-advent-day]').length,31);
 assert.match(doc.querySelector('.preview-brand').textContent,/TREE ON SUI/);
 assert.equal(doc.querySelector('[data-preview-count]').textContent,'2 / 31');
 assert.equal(doc.querySelector('[data-advent-day="25"]').dataset.adventStatus,'today');
 assert.equal(doc.querySelector('[data-advent-day="26"]').disabled,true);
 doc.querySelector('[data-preview-reveal]').click();
 assert.equal(doc.querySelector('[data-preview-count]').textContent,'3 / 31');
 assert.equal(doc.querySelector('[data-preview-streak]').textContent,'1 day');
 assert.equal(doc.querySelector('[data-preview-deadline]').textContent,'Dec 27 · 00:00 UTC');
 assert.equal(doc.querySelector('[data-advent-day="25"]').getAttribute('aria-pressed'),'true');
 assert.match(doc.querySelector('[data-advent-detail]').textContent,/Today’s reveal/);
 doc.querySelector('[data-preview-recover]').click();
 assert.equal(doc.querySelector('[data-preview-count]').textContent,'4 / 31');
 assert.equal(doc.querySelector('[data-preview-streak]').textContent,'1 day');
 assert.equal(doc.querySelector('[data-advent-day="3"]').dataset.adventStatus,'recovered');
 assert.match(doc.querySelector('[data-advent-detail]').textContent,/December 3 check-in restored/);
 doc.querySelector('[data-preview-reset]').click();
 assert.equal(doc.querySelector('[data-preview-count]').textContent,'2 / 31');
 assert.equal(doc.querySelector('[data-preview-streak]').textContent,'0 days');
 assert.equal(doc.querySelector('[data-advent-day="25"]').dataset.adventStatus,'today');
 assert.equal(doc.querySelector('[data-advent-day="3"]').dataset.adventStatus,'missed');
 assert.equal(doc.querySelector('[data-advent-day="10"]').getAttribute('aria-pressed'),'true');
 assert.equal(doc.querySelector('[data-preview-reveal]').disabled,false);
 assert.equal(requests,0);
 widget.destroy();dom.window.close();
});


test('the Christmas countdown ends at25; winter bonus preserves26–31 attendance and readable labels',()=>{
 const dom=new JSDOM('<section class="arcade-attendance-forest"><div class="forest-landscape"></div></section>',{pretendToBeVisual:true});
 const doc=dom.window.document,widget=mountAdventGrove({card:doc.querySelector('section')});
 const p={...snapshot(A,['2026-12-01','2026-12-02','2026-12-05','2026-12-25','2026-12-26'],[]),dateKey:'2026-12-27',missedDates:[]};
 widget.update(p,{wallet:A,fresh:true});
 assert.equal(doc.querySelectorAll('[data-advent-calendar] [data-advent-day]').length,25);
 assert.equal(doc.querySelectorAll('[data-advent-bonus-calendar] [data-advent-day]').length,6);
 assert.equal(doc.querySelector('[data-advent-saved-count]').textContent,'4 / 25 opened');
 assert.equal(doc.querySelector('[data-advent-bonus-count]').textContent,'1 / 6 opened');
 for(const day of [1,2,5,25,26]) assert.equal(doc.querySelector('[data-advent-day="'+day+'"] .advent-tile-name').textContent,ADVENT_SHORT_NAMES[day-1]);
 assert.equal(doc.querySelector('[data-advent-day="27"]').disabled,true);
 assert.equal(doc.querySelector('[data-advent-day="27"] .advent-tree-illustrated'),null);
 const bonus=doc.querySelector('[data-advent-day="26"]');bonus.focus();bonus.click();
 assert.equal(doc.activeElement.dataset.adventDay,'26');
 assert.match(doc.querySelector('[data-advent-detail]').textContent,/WINTER BONUS/);
 doc.querySelector('[data-advent-period="christmas"]').click();
 doc.querySelector('[data-advent-day="25"]').click();
 assert.match(doc.querySelector('[data-advent-detail]').textContent,/CHRISTMAS DAY/);
 widget.destroy();dom.window.close();
});

function compactFixture(p=snapshot()) {
 const dom=new JSDOM('<section class="arcade-attendance-forest"><div class="forest-landscape"></div></section>',{pretendToBeVisual:true});
 const doc=dom.window.document,widget=mountAdventGrove({card:doc.querySelector('section')});
 widget.update(p,{wallet:p.wallet,fresh:true});
 return {doc,widget,view:dom.window,
  section:()=>doc.querySelector('#arcade-advent-grove'),
  visibleDays:()=>[...doc.querySelectorAll('[data-advent-day]')].filter(tile=>!tile.closest('[hidden]')).map(tile=>Number(tile.dataset.adventDay)),
  close(){widget.destroy();dom.window.close();}
 };
}

test('compact Christmas starts with one week while all saved dates and the six-day Winter entry stay available',()=>{
 const x=compactFixture();try {
  assert.deepEqual(x.visibleDays(),[1,2,3,4,5,6,7]);
  assert.equal(x.doc.querySelectorAll('[data-advent-day]').length,31);
  assert.equal(x.doc.querySelectorAll('[role="tab"]').length,2);
  const winter=x.doc.querySelector('[data-advent-period="winter"]');
  assert.equal(winter.closest('[hidden]'),null);
  assert.match(winter.textContent,/Winter Bonus.*December 26–31.*0 \/ 6 opened/);
  assert.equal(x.doc.querySelector('[data-advent-week-label]').textContent,'December 1–7');
  assert.equal(x.doc.querySelector('[data-advent-week-previous]').disabled,true);
  assert.equal(x.doc.querySelector('[data-advent-show-all]').getAttribute('aria-expanded'),'false');
  assert.equal(x.doc.querySelector('[data-advent-day="8"]').hidden,true);
  assert.equal(x.doc.querySelector('[data-advent-day="8"]').disabled,true);
 }finally{x.close();}
});

test('expanding, selecting a saved date and returning to one week preserves its art and keyboard focus',()=>{
 const p={...snapshot(A,['2026-12-01','2026-12-15'],[]),dateKey:'2026-12-16'};
 const x=compactFixture(p);try {
  assert.deepEqual(x.visibleDays(),[15,16,17,18,19,20,21]);
  const expand=x.doc.querySelector('[data-advent-show-all]');expand.focus();expand.click();
  assert.equal(expand.getAttribute('aria-expanded'),'true');assert.equal(x.visibleDays().length,25);
  const first=x.doc.querySelector('[data-advent-day="1"]');first.focus();first.click();
  assert.equal(x.doc.activeElement.dataset.adventDay,'1');
  assert.equal(x.doc.querySelector('[data-advent-detail] [data-advent-illustration]').dataset.adventIllustration,'1');
  expand.focus();expand.click();
  assert.equal(x.doc.activeElement,expand);
  assert.equal(expand.getAttribute('aria-expanded'),'false');
  assert.deepEqual(x.visibleDays(),[1,2,3,4,5,6,7]);
  assert.equal(x.doc.querySelector('[data-advent-day="1"]').getAttribute('aria-pressed'),'true');
  assert.equal(x.doc.querySelector('[data-advent-day="15"]').hidden,true);
 }finally{x.close();}
});

test('week navigation stays within December 1–25 and cannot reveal unearned or hidden dates',()=>{
 const x=compactFixture();try {
  const next=x.doc.querySelector('[data-advent-week-next]');
  next.click();assert.deepEqual(x.visibleDays(),[8,9,10,11,12,13,14]);
  const before=x.doc.querySelector('[data-advent-detail]').textContent;
  x.doc.querySelector('[data-advent-day="8"]').click();
  x.doc.querySelector('[data-advent-day="1"]').click();
  assert.equal(x.doc.querySelector('[data-advent-detail]').textContent,before);
  next.click();next.click();assert.deepEqual(x.visibleDays(),[22,23,24,25]);
  assert.equal(next.disabled,true);next.click();assert.deepEqual(x.visibleDays(),[22,23,24,25]);
  x.doc.querySelector('[data-advent-week-previous]').click();
  assert.deepEqual(x.visibleDays(),[15,16,17,18,19,20,21]);
  assert.equal(x.doc.querySelectorAll('[data-advent-calendar] image').length,3,'Navigation never creates future art');
 }finally{x.close();}
});

test('Winter is reachable immediately with keyboard tabs, honest empty copy and six locked future doors',()=>{
 const x=compactFixture();try {
  const christmas=x.doc.querySelector('[data-advent-period="christmas"]'),winter=x.doc.querySelector('[data-advent-period="winter"]');
  christmas.focus();christmas.dispatchEvent(new x.view.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
  assert.equal(x.doc.activeElement,winter);assert.equal(winter.tabIndex,0);assert.equal(christmas.tabIndex,-1);
  assert.equal(winter.getAttribute('aria-selected'),'true');assert.equal(christmas.getAttribute('aria-selected'),'false');
  assert.equal(x.doc.getElementById(winter.getAttribute('aria-controls')).hidden,false);
  assert.equal(x.doc.getElementById(christmas.getAttribute('aria-controls')).hidden,true);
  assert.deepEqual(x.visibleDays(),[26,27,28,29,30,31]);
  assert.equal(x.doc.querySelectorAll('[data-advent-bonus-calendar] button:disabled').length,6);
  assert.equal(x.doc.querySelector('[data-advent-detail] image'),null);
  assert.match(x.doc.querySelector('[data-advent-detail]').textContent,/Winter Bonus begins December 26/);
  assert.match(x.doc.querySelector('.advent-bonus-description').textContent,/Each date opens on its own/);
  winter.dispatchEvent(new x.view.KeyboardEvent('keydown',{key:'Home',bubbles:true,cancelable:true}));
  assert.equal(x.doc.activeElement,christmas);assert.equal(christmas.getAttribute('aria-selected'),'true');
  assert.equal(x.doc.querySelector('[data-advent-detail] [data-advent-illustration]').dataset.adventIllustration,'5');
  christmas.dispatchEvent(new x.view.KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));
  assert.equal(x.doc.activeElement,winter);
 }finally{x.close();}
});

test('fresh Christmas Day rollover chooses Winter without showing old Christmas art or awarding a bonus',()=>{
 const p={...snapshot(A,['2026-12-25'],[]),dateKey:'2026-12-25'};
 const x=compactFixture(p);try {
  assert.equal(x.section().dataset.adventActivePeriod,'christmas');
  assert.equal(x.doc.querySelector('[data-advent-detail] [data-advent-illustration]').dataset.adventIllustration,'25');
  x.widget.update({...p,dateKey:'2026-12-26'},{wallet:A,fresh:false});
  assert.equal(x.section().dataset.adventActivePeriod,'christmas','A stale snapshot cannot consume the fresh rollover transition');
  x.widget.update({...p,dateKey:'2026-12-26'},{wallet:A,fresh:true});
  assert.equal(x.section().dataset.adventActivePeriod,'winter');
  assert.deepEqual(x.visibleDays(),[26,27,28,29,30,31]);
  assert.equal(x.doc.querySelector('[data-advent-detail] image'),null);
  assert.equal(x.doc.querySelector('[data-advent-bonus-count]').textContent,'0 / 6 opened');
  assert.equal(x.doc.querySelector('[data-advent-day="26"]').dataset.adventStatus,'today');
  assert.equal(x.doc.querySelector('[data-advent-day="26"]').disabled,true);
 }finally{x.close();}
});

test('one Winter check-in unlocks its own tree independently and a recovered Christmas date returns to its week',()=>{
 const p={...snapshot(A,['2026-12-26'],[]),dateKey:'2026-12-27',missedDates:['2026-12-24']};
 const x=compactFixture(p);try {
  assert.equal(x.section().dataset.adventActivePeriod,'winter');
  assert.equal(x.doc.querySelector('[data-advent-saved-count]').textContent,'0 / 25 opened');
  assert.equal(x.doc.querySelector('[data-advent-bonus-count]').textContent,'1 / 6 opened');
  assert.equal(x.doc.querySelector('[data-advent-detail] [data-advent-illustration]').dataset.adventIllustration,'26');
  const recovered={...p,checkedDates:['2026-12-24','2026-12-26'],recoveredDates:['2026-12-24'],missedDates:[]};
  x.widget.update(recovered,{wallet:A,fresh:true});
  assert.equal(x.section().dataset.adventActivePeriod,'christmas');
  assert.deepEqual(x.visibleDays(),[22,23,24,25]);
  assert.match(x.doc.querySelector('[data-advent-detail]').textContent,/December 24 check-in restored/);
  assert.equal(x.doc.querySelector('[data-advent-day="25"]').disabled,true);
 }finally{x.close();}
});

test('calendar choices survive a stale refresh but clear with wallet changes and sign-out',()=>{
 const p=snapshot();const x=compactFixture(p);try {
  x.doc.querySelector('[data-advent-show-all]').click();
  x.doc.querySelector('[data-advent-period="winter"]').click();
  x.widget.update(p,{wallet:A,fresh:false});
  assert.equal(x.section().dataset.adventActivePeriod,'winter');
  assert.match(x.doc.querySelector('.advent-freshness').textContent,/last saved attendance/);
  x.widget.update(snapshot(B,['2026-12-01'],[]),{wallet:B,fresh:true});
  assert.equal(x.section().dataset.adventActivePeriod,'christmas');
  assert.equal(x.doc.querySelector('[data-advent-show-all]').getAttribute('aria-expanded'),'false');
  assert.deepEqual(x.visibleDays(),[1,2,3,4,5,6,7]);
  assert.equal(x.doc.querySelector('[data-advent-day="5"]').disabled,true);
  x.widget.update(null,{wallet:null,fresh:false});
  assert.equal(x.section().hidden,true);assert.equal(x.doc.querySelectorAll('[data-advent-day]').length,0);
  assert.equal(x.doc.querySelector('[data-advent-detail]').textContent,'');
 }finally{x.close();}
});

