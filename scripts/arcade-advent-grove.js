// December 2026 visual Advent Grove. Read-only: awards, streaks and payments are server-owned.
export const ADVENT_MONTH = '2026-12';
export const ADVENT_DAYS = Object.freeze([
  'Christmas Lights', 'Christmas Wreath', 'Gingerbread Grove', 'Christmas Stockings', 'Golden Bells',
  'Snowman’s Rest', 'Reindeer Grove', 'Candy Cane Crossing', 'Holly & Berries',
  'Nutcracker Sentinel', 'Snowflake Wishes', 'Christmas Bows', 'Giftwood', 'Winter Lantern',
  'Drummer’s Branch', 'Mistletoe Magic', 'Turtle Doves', 'Christmas Angel',
  'Cocoa Hearth', 'Garden Bot’s Workshop', 'Caroling Grove', 'Poinsettia Protector',
  'North Star', 'Christmas Eve Sleigh', 'Tree Hero Christmas Tree', 'Boxing Day Glow',
  'Moonlit Frost', 'Winter Wishes', 'Evergreen Resolve', 'Golden Countdown',
  'Midnight Celebration',
]);
export const ADVENT_SHORT_NAMES = Object.freeze([
  'Christmas lights', 'Wreath', 'Gingerbread', 'Stockings', 'Golden bells', 'Snowman', 'Reindeer',
  'Candy canes', 'Holly & berries', 'Nutcracker', 'Snowflakes', 'Red bows', 'Presents', 'Lantern',
  'Toy drum', 'Mistletoe', 'Turtle doves', 'Angel', 'Hot cocoa', 'Bot’s workshop', 'Carolers',
  'Poinsettias', 'North Star', 'Santa’s sleigh', 'Christmas Day', 'Gift boxes', 'Moonlit frost',
  'Winter wishes', 'Evergreen', 'Countdown', 'New Year’s Eve',
]);
export const ADVENT_DESCRIPTIONS = Object.freeze([
  'Warm Christmas lights, red-and-gold baubles and a shining star dress the Tree Hero tree.',
  'An evergreen wreath and a bright red bow welcome Christmas to the grove.',
  'Iced gingerbread people and cookies bring a familiar Christmas favorite to the branches.',
  'Red Christmas stockings with snowy white cuffs hang ready for Christmas morning.',
  'Golden Christmas bells tied with red ribbon ring in the festive season.',
  'A snowman in a top hat and scarf keeps watch beside the snowy tree.',
  'An antlered reindeer visits the grove, ready for Christmas Eve.',
  'Red-and-white striped candy canes bring a sweet Christmas flourish.',
  'Glossy holly leaves and bright red berries decorate the branches.',
  'A traditional nutcracker soldier stands guard beside the Christmas tree.',
  'White snowflake ornaments sparkle among the winter branches.',
  'Large red velvet bows dress the tree for Christmas.',
  'Ribbon-wrapped presents gather beneath the decorated branches.',
  'A warm candle glows inside a traditional Christmas lantern.',
  'A festive toy drum and drumsticks bring music to the grove.',
  'Mistletoe and its white berries add a familiar Christmas decoration.',
  'Two turtle doves nestle among the branches as a peaceful holiday ornament.',
  'A winged Christmas angel watches over the glowing tree.',
  'Hot cocoa and a candy cane make a cozy stop beside the Christmas hearth.',
  'Garden Bot wears an elf hat while preparing Christmas toys.',
  'Christmas carolers gather around their songbook beside the tree.',
  'Bright red poinsettias add their familiar Christmas color.',
  'A brilliant golden star lights the way to Christmas.',
  'A present-filled sleigh gets ready for its Christmas Eve journey.',
  'Tree Hero joins the glowing Christmas tree for the December 25 celebration.',
  'Gift boxes and ribbons keep the grove festive after Christmas Day.',
  'Silvery frost and a crescent moon settle over the winter branches.',
  'A glowing lantern and snowy branches carry warm wishes through winter.',
  'Evergreen branches, pinecones and fresh snow celebrate the close of December.',
  'A golden clock counts down toward a new year.',
  'Golden starbursts welcome New Year’s Eve in the winter grove.',
]);
// One finished, transparent illustration per date; shared by the growing grove and calendar.
// Keep the original sheet export available to existing preview consumers.
export const ADVENT_ART_ASSET = '/assets/arcade-seasonal/advent-art-preview.png';
export const ADVENT_ART_DIRECTORY = '/assets/arcade-seasonal/christmas-2026';
export const ADVENT_ILLUSTRATED_DAYS = Object.freeze(Array.from({ length: 31 }, (_, i) => i + 1));
export function adventTreeImage(day, size) {
  if (!Number.isInteger(day) || day < 1 || day > 31) return null;
  const asset = ADVENT_ART_DIRECTORY + '/day-' + String(day).padStart(2, '0') + '.png';
  // The site's existing Image CDN keeps small calendar/grove tiles light while preserving the source art.
  return size === 256 || size === 768
    ? '/.netlify/images?url=' + encodeURIComponent(asset) + '&w=' + size + '&fit=contain&fm=webp&q=85' : asset;
}
const keyOf = day => ADVENT_MONTH+'-'+String(day).padStart(2,'0');
const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function adventTreeSVG(day, large=false) {
  const asset = adventTreeImage(day, large ? 768 : 256);
  if (!asset) return '';
  const name = ADVENT_DAYS[day-1];
  return '<svg class="advent-tree-svg advent-tree-illustrated'+(large?' advent-tree-svg--large':'')+'" data-advent-illustration="'+day+'" viewBox="0 0 1254 1254" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+escape(name)+'">'
    +'<title>'+escape(name)+'</title><image href="'+escape(asset)+'" width="1254" height="1254" preserveAspectRatio="xMidYMid meet" /></svg>';
}
export function adventDayStatus(day, snapshot, signedIn=true) {
  if (!signedIn || snapshot?.monthKey!==ADVENT_MONTH) return 'future';
  const key = keyOf(day);
  if (snapshot.checkedDates.includes(key)) return snapshot.recoveredDates.includes(key) ? 'recovered' : 'saved';
  if (day > Number(snapshot.dateKey.slice(-2))) return 'future';
  if (day===Number(snapshot.dateKey.slice(-2))) return 'today';
  if (!snapshot.checkedDates.length || key < snapshot.checkedDates[0]) return 'unvisited';
  return snapshot.missedDates.includes(key) ? 'missed' : 'unvisited';
}
export function mountAdventGrove({ card, doc = card?.ownerDocument }={}) {
  if (!card || !doc) return null;
  const section = doc.createElement('section');
  section.id = 'arcade-advent-grove';
  section.className = 'arcade-advent-grove';
  section.hidden = true;
  section.innerHTML = '<div class="advent-heading"><div><span>DECEMBER 2026</span><h4>Tree Hero’s Advent Grove</h4></div><p>One holiday tree for each saved check-in</p></div>'
    + '<div class="advent-periods" role="tablist" aria-label="December calendars">'
    + '<button type="button" id="advent-christmas-tab" data-advent-period="christmas" role="tab" aria-controls="advent-christmas-panel" aria-selected="true"><strong>Christmas Countdown</strong><span class="advent-period-dates">December 1–25</span><span class="advent-period-count" data-advent-saved-count></span></button>'
    + '<button type="button" id="advent-winter-tab" data-advent-period="winter" role="tab" aria-controls="advent-winter-panel" aria-selected="false" tabindex="-1"><strong>Winter Bonus</strong><span class="advent-period-dates">December 26–31</span><span class="advent-period-count" data-advent-bonus-count></span></button></div>'
    + '<p class="advent-freshness" role="status" aria-live="polite"></p>'
    + '<div class="advent-layout"><div class="advent-detail" data-advent-detail aria-labelledby="advent-feature-title"></div>'
    + '<div class="advent-overview"><div id="advent-christmas-panel" data-advent-panel="christmas" role="tabpanel" aria-labelledby="advent-christmas-tab" tabindex="0">'
    + '<div class="advent-calendar-heading"><h5>Countdown to Christmas</h5><button type="button" class="advent-calendar-expand" data-advent-show-all aria-expanded="false" aria-controls="advent-christmas-dates">Show all 25 days</button></div>'
    + '<div class="advent-week-controls" data-advent-week-controls><button type="button" data-advent-week-previous aria-label="Previous Christmas week">← Previous</button><span data-advent-week-label role="status" aria-live="polite"></span><button type="button" data-advent-week-next aria-label="Next Christmas week">Next →</button></div>'
    + '<div class="advent-calendar" id="advent-christmas-dates" data-advent-calendar aria-label="Christmas countdown, December 1 to 25"></div></div>'
    + '<div class="advent-bonus" id="advent-winter-panel" data-advent-panel="winter" role="tabpanel" aria-labelledby="advent-winter-tab" tabindex="0" hidden><div class="advent-calendar-heading"><h5>Winter Bonus <span>December 26–31</span></h5></div>'
    + '<p class="advent-bonus-description">Keep checking in after Christmas to reveal six more winter trees. Each date opens on its own; all 25 Christmas days are not required.</p>'
    + '<div class="advent-calendar" data-advent-bonus-calendar aria-label="Winter bonus, December 26 to 31"></div></div>'
    + '<p class="advent-legend"><span><b class="advent-symbol is-saved">✓</b> Saved</span><span><b class="advent-symbol is-recovered">✓</b> Recovered</span><span><b class="advent-symbol is-missed">•</b> Missed</span><span><b class="advent-symbol is-future">◇</b> Future</span></p></div></div>';
  const landscape = card.querySelector('.forest-landscape');
  if (landscape) landscape.after(section); else card.append(section);
  const tabs = [...section.querySelectorAll('button[data-advent-period]')];
  const christmasPanel = section.querySelector('[data-advent-panel="christmas"]');
  const winterPanel = section.querySelector('[data-advent-panel="winter"]');
  const expand = section.querySelector('[data-advent-show-all]');
  const weekControls = section.querySelector('[data-advent-week-controls]');
  const previous = section.querySelector('[data-advent-week-previous]');
  const next = section.querySelector('[data-advent-week-next]');
  const weekLabel = section.querySelector('[data-advent-week-label]');
  const periodForDay = day => day > 25 ? 'winter' : 'christmas';
  const weekForDay = day => Math.floor((Math.max(1, Math.min(25, day)) - 1) / 7);
  let lastWallet=null, selected=null, lastState='';
  let latest=null, latestFresh=false, latestWallet=null;
  let period=null, week=0, expanded=false, periodChosen=false, lastFreshDate=null;
  const savedInPeriod = () => latest?.checkedDates.filter(date => periodForDay(Number(date.slice(-2))) === period) || [];
  const latestSavedInPeriod = () => Number(savedInPeriod().at(-1)?.slice(-2)) || null;
  function resetView() {
    selected=null;period=null;week=0;expanded=false;periodChosen=false;lastFreshDate=null;lastState='';
  }
  function hide() {
    section.hidden=true;card.removeAttribute('data-advent-visible');
    section.removeAttribute('data-advent-active-period');section.removeAttribute('data-advent-expanded');
    section.querySelector('[data-advent-detail]').replaceChildren();
    section.querySelector('[data-advent-calendar]').replaceChildren();
    section.querySelector('[data-advent-bonus-calendar]').replaceChildren();
    section.querySelector('[data-advent-saved-count]').textContent='';
    section.querySelector('[data-advent-bonus-count]').textContent='';
    section.querySelector('.advent-freshness').textContent='';
    resetView();
  }
  function render() {
    if (!latest || latest.monthKey!==ADVENT_MONTH || !latestWallet || latest.wallet!==latestWallet) { hide(); return; }
    section.hidden=false;card.dataset.adventVisible='true';
    const snapshot=latest, today=Number(snapshot.dateKey.slice(-2));
    if (!period) { period=periodForDay(today);week=weekForDay(today); }
    if (selected && (!snapshot.checkedDates.includes(keyOf(selected)) || periodForDay(selected)!==period)) selected=null;
    if (!selected) selected=latestSavedInPeriod();
    const stateKey=JSON.stringify([snapshot.wallet,snapshot.dateKey,snapshot.checkedDates,snapshot.recoveredDates,snapshot.missedDates,latestFresh,selected,period,week,expanded]);
    if (stateKey===lastState) return;
    lastState=stateKey;
    section.dataset.adventFresh=String(latestFresh);
    section.dataset.adventActivePeriod=period;
    section.dataset.adventExpanded=String(period==='christmas' && expanded);
    section.querySelector('.advent-freshness').textContent=latestFresh
      ? 'Every saved check-in grows your grove and opens its calendar door. Select an opened door to see the artwork.' : 'Showing last saved attendance while the Arcade refreshes.';
    const christmasCount=snapshot.checkedDates.filter(date=>Number(date.slice(-2))<=25).length;
    section.querySelector('[data-advent-saved-count]').textContent=christmasCount+' / 25 opened';
    section.querySelector('[data-advent-bonus-count]').textContent=(snapshot.checkedDates.length-christmasCount)+' / 6 opened';
    for (const tab of tabs) {
      const active=tab.dataset.adventPeriod===period;
      tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
    }
    christmasPanel.hidden=period!=='christmas';winterPanel.hidden=period!=='winter';
    expand.setAttribute('aria-expanded',String(expanded));
    expand.textContent=expanded?'Show one week':'Show all 25 days';
    weekControls.hidden=expanded;
    previous.disabled=week===0;next.disabled=week===3;
    const first=week*7+1, last=Math.min(25,first+6);
    weekLabel.textContent='December '+first+'–'+last;
    const calendar=section.querySelector('[data-advent-calendar]');
    const overview=section.querySelector('.advent-overview');
    const focusedDay=overview.contains(doc.activeElement)?doc.activeElement?.dataset.adventDay:null;
    const tiles=ADVENT_DAYS.map((name,index)=>{
      const day=index+1, status=adventDayStatus(day,snapshot,true), earned=status==='saved'||status==='recovered', pick=day===selected;
      const symbol=status==='recovered'?'<span class="advent-tile-marker is-recovered" aria-hidden="true">✓</span>'
        : status==='saved'?'<span class="advent-tile-marker is-saved" aria-hidden="true">✓</span>'
        : status==='missed'?'<span class="advent-tile-marker is-missed" aria-hidden="true">•</span>':'';
      const label=earned?name+', '+(status==='recovered'?'recovered; check-in restored':'saved')
        :status==='today'?'today, check-in available':status==='future'?'future, opens December '+day:status==='unvisited'?'not checked in':'missed check-in';
      const hidden=day<=25 && !expanded && (day<first || day>last);
      return '<button type="button" class="advent-tile" data-advent-day="'+day+'" data-advent-status="'+status+'" aria-pressed="'+pick+'" aria-label="December '+day+': '+escape(label)+'"'+(earned?'':' disabled')+(hidden?' hidden':'')+'>'
        +'<span class="advent-tile-number">'+day+'</span>'+(earned?adventTreeSVG(day):'<span class="advent-tile-closed" aria-hidden="true">'+(status==='missed'?'•':status==='today'?'✦':'◇')+'</span>')
        +symbol+(earned?'<span class="advent-tile-name" aria-hidden="true">'+escape(ADVENT_SHORT_NAMES[index])+'</span>':'')+'</button>';
    });
    calendar.innerHTML=tiles.slice(0,25).join('');
    section.querySelector('[data-advent-bonus-calendar]').innerHTML=tiles.slice(25).join('');
    if (focusedDay) {
      const visibleTile = day => {
        const tile=overview.querySelector('[data-advent-day="'+day+'"]:not([disabled])');
        return tile && !tile.hidden && !tile.closest('[data-advent-panel]').hidden ? tile : null;
      };
      (visibleTile(focusedDay) || visibleTile(selected) || tabs.find(tab=>tab.dataset.adventPeriod===period))?.focus({preventScroll:true});
    }
    const detail=section.querySelector('[data-advent-detail]');
    if (selected) {
      const status=adventDayStatus(selected,snapshot,true), isToday=keyOf(selected)===snapshot.dateKey;
      detail.innerHTML='<div class="advent-feature-topline"><span>'+(isToday?'Today’s reveal':'From your grove')+'</span><span>DEC '+selected+'</span></div>'
        +'<div class="advent-feature-art">'+adventTreeSVG(selected,true)+'</div><div class="advent-feature-copy">'
        +'<span>DECEMBER '+selected+' · '+(selected===25?'CHRISTMAS DAY':selected>25?'WINTER BONUS':'CHRISTMAS COUNTDOWN')+'</span>'
        +'<h5 id="advent-feature-title">'+escape(ADVENT_DAYS[selected-1])+'</h5>'
        +'<p class="advent-art-description">'+escape(ADVENT_DESCRIPTIONS[selected-1])+'</p>'
        +'<p class="advent-feature-status" data-advent-feature-status="'+status+'">'+(status==='recovered'?'December '+selected+' check-in restored.':'Saved for December '+selected+'.')+'</p></div>';
    } else if (period==='winter') detail.innerHTML='<div class="advent-empty advent-empty--winter"><span aria-hidden="true">26–31</span><h5 id="advent-feature-title">'+(today<26?'Winter Bonus begins December 26':'Your winter tree is waiting')+'</h5><p>Save a daily check-in from December 26–31 to reveal that day’s winter tree and keep growing your December grove.</p></div>';
    else detail.innerHTML='<div class="advent-empty"><span aria-hidden="true">✦</span><h5 id="advent-feature-title">Your first holiday tree awaits</h5><p>Complete a check-in from December 1–25 to reveal that day’s Christmas tree.</p></div>';
  }
  function choosePeriod(value, focus=false) {
    if (!['christmas','winter'].includes(value) || !latest || section.hidden) return;
    period=value;periodChosen=true;selected=latestSavedInPeriod();
    if (period==='christmas') week=weekForDay(selected || Number(latest.dateKey.slice(-2)));
    lastState='';render();
    if (focus) tabs.find(tab=>tab.dataset.adventPeriod===period)?.focus({preventScroll:true});
  }
  const onClick=event=>{
    const tab=event.target.closest?.('button[data-advent-period]');
    if (tab && section.contains(tab)) { choosePeriod(tab.dataset.adventPeriod);return; }
    const control=event.target.closest?.('[data-advent-week-previous],[data-advent-week-next],[data-advent-show-all]');
    if (control && section.contains(control) && !control.disabled && period==='christmas') {
      if (control===expand) {
        expanded=!expanded;
        if (!expanded) week=weekForDay(selected || Number(latest.dateKey.slice(-2)));
      } else week=Math.max(0,Math.min(3,week+(control===previous?-1:1)));
      lastState='';render();return;
    }
    const tile=event.target.closest?.('[data-advent-day]');
    if (!tile || !section.contains(tile) || tile.disabled || tile.hidden || tile.closest('[data-advent-panel]').hidden) return;
    selected=Number(tile.dataset.adventDay);
    lastState='';render();
  };
  const onKeyDown=event=>{
    const tab=event.target.closest?.('button[data-advent-period]');
    if (!tab || !section.contains(tab)) return;
    const index=tabs.indexOf(tab);
    const target=event.key==='Home'?0:event.key==='End'?tabs.length-1:event.key==='ArrowRight'?(index+1)%tabs.length:event.key==='ArrowLeft'?(index+tabs.length-1)%tabs.length:null;
    if (target===null) return;
    event.preventDefault();choosePeriod(tabs[target].dataset.adventPeriod,true);
  };
  section.addEventListener('click',onClick);
  section.addEventListener('keydown',onKeyDown);
  const controller={
    update(snapshot,{wallet=null,fresh=false}={}) {
      const sameWallet=wallet===lastWallet;
      if (!sameWallet){resetView();lastWallet=wallet;}
      if (sameWallet && fresh && latest?.wallet===wallet && snapshot?.wallet===wallet && latest.monthKey===snapshot.monthKey) {
        const newlySaved=snapshot.checkedDates.filter(date=>!latest.checkedDates.includes(date)).at(-1);
        if (newlySaved) {
          selected=Number(newlySaved.slice(-2));period=periodForDay(selected);week=weekForDay(selected);
        } else if (!periodChosen && lastFreshDate && periodForDay(Number(lastFreshDate.slice(-2)))!==periodForDay(Number(snapshot.dateKey.slice(-2)))) {
          period=periodForDay(Number(snapshot.dateKey.slice(-2)));selected=null;week=weekForDay(Number(snapshot.dateKey.slice(-2)));
        }
      }
      if (fresh && wallet && snapshot?.wallet===wallet && snapshot.monthKey===ADVENT_MONTH) lastFreshDate=snapshot.dateKey;
      latest=snapshot;latestWallet=wallet;latestFresh=Boolean(fresh);
      render();
    },
    destroy(){section.removeEventListener('click',onClick);section.removeEventListener('keydown',onKeyDown);section.remove();card.removeAttribute('data-advent-visible');},
  };
  return controller;
}
