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
    + '<p class="advent-freshness" role="status" aria-live="polite"></p>'
    + '<div class="advent-layout"><div class="advent-detail" data-advent-detail aria-labelledby="advent-feature-title"></div>'
    + '<div class="advent-overview"><div class="advent-calendar-heading"><h5>Countdown to Christmas</h5><span data-advent-saved-count></span></div>'
    + '<div class="advent-calendar" data-advent-calendar aria-label="Christmas countdown, December 1 to 25"></div>'
    + '<div class="advent-bonus"><div class="advent-calendar-heading"><h5>Winter Bonus <span>December 26–31</span></h5><span data-advent-bonus-count></span></div><div class="advent-calendar" data-advent-bonus-calendar aria-label="Winter bonus, December 26 to 31"></div></div>'
    + '<p class="advent-legend"><span><b class="advent-symbol is-saved">✓</b> Saved</span><span><b class="advent-symbol is-recovered">✓</b> Recovered</span><span><b class="advent-symbol is-missed">•</b> Missed</span><span><b class="advent-symbol is-future">◇</b> Future</span></p></div></div>';
  const landscape = card.querySelector('.forest-landscape');
  if (landscape) landscape.after(section); else card.append(section);
  let lastWallet=null, selected=null, lastState='';
  let latest=null, latestFresh=false, latestWallet=null;
  function hide() {
    section.hidden=true;card.removeAttribute('data-advent-visible');
    section.querySelector('[data-advent-detail]').replaceChildren();
    section.querySelector('[data-advent-calendar]').replaceChildren();
    section.querySelector('[data-advent-bonus-calendar]').replaceChildren();
    section.querySelector('[data-advent-saved-count]').textContent='';
    section.querySelector('[data-advent-bonus-count]').textContent='';
    section.querySelector('.advent-freshness').textContent='';
    selected=null;lastState='';
  }
  function render() {
    if (!latest || latest.monthKey!==ADVENT_MONTH || !latestWallet || latest.wallet!==latestWallet) { hide(); return; }
    section.hidden=false;card.dataset.adventVisible='true';
    const snapshot=latest;
    if (selected && !snapshot.checkedDates.includes(keyOf(selected))) selected=null;
    if (!selected) selected=Number(snapshot.checkedDates.at(-1)?.slice(-2)) || null;
    const stateKey=JSON.stringify([snapshot.wallet,snapshot.dateKey,snapshot.checkedDates,snapshot.recoveredDates,snapshot.missedDates,latestFresh,selected]);
    if (stateKey===lastState) return;
    lastState=stateKey;
    section.dataset.adventFresh=String(latestFresh);
    section.querySelector('.advent-freshness').textContent=latestFresh
      ? 'Every saved check-in grows your grove and opens its calendar door. Select an opened door to see the artwork.' : 'Showing last saved attendance while the Arcade refreshes.';
    const christmasCount=snapshot.checkedDates.filter(date=>Number(date.slice(-2))<=25).length;
    section.querySelector('[data-advent-saved-count]').textContent=christmasCount+' / 25 opened';
    section.querySelector('[data-advent-bonus-count]').textContent=(snapshot.checkedDates.length-christmasCount)+' / 6 opened';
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
      return '<button type="button" class="advent-tile" data-advent-day="'+day+'" data-advent-status="'+status+'" aria-pressed="'+pick+'" aria-label="December '+day+': '+escape(label)+'"'+(earned?'':' disabled')+'>'
        +'<span class="advent-tile-number">'+day+'</span>'+(earned?adventTreeSVG(day):'<span class="advent-tile-closed" aria-hidden="true">'+(status==='missed'?'•':status==='today'?'✦':'◇')+'</span>')
        +symbol+(earned?'<span class="advent-tile-name" aria-hidden="true">'+escape(ADVENT_SHORT_NAMES[index])+'</span>':'')+'</button>';
    });
    calendar.innerHTML=tiles.slice(0,25).join('');
    section.querySelector('[data-advent-bonus-calendar]').innerHTML=tiles.slice(25).join('');
    if (focusedDay) overview.querySelector('[data-advent-day="'+focusedDay+'"]:not([disabled])')?.focus({preventScroll:true});
    const detail=section.querySelector('[data-advent-detail]');
    if (selected) {
      const status=adventDayStatus(selected,snapshot,true), today=keyOf(selected)===snapshot.dateKey;
      detail.innerHTML='<div class="advent-feature-topline"><span>'+(today?'Today’s reveal':'From your grove')+'</span><span>DEC '+selected+'</span></div>'
        +'<div class="advent-feature-art">'+adventTreeSVG(selected,true)+'</div><div class="advent-feature-copy">'
        +'<span>DECEMBER '+selected+' · '+(selected===25?'CHRISTMAS DAY':selected>25?'WINTER BONUS':'CHRISTMAS COUNTDOWN')+'</span>'
        +'<h5 id="advent-feature-title">'+escape(ADVENT_DAYS[selected-1])+'</h5>'
        +'<p class="advent-art-description">'+escape(ADVENT_DESCRIPTIONS[selected-1])+'</p>'
        +'<p class="advent-feature-status" data-advent-feature-status="'+status+'">'+(status==='recovered'?'December '+selected+' check-in restored.':'Saved for December '+selected+'.')+'</p></div>';
    } else detail.innerHTML='<div class="advent-empty"><span aria-hidden="true">✦</span><h5 id="advent-feature-title">Your first holiday tree awaits</h5><p>Complete a December check-in to reveal your first tree.</p></div>';
  }
  const onClick=event=>{
    const tile=event.target.closest?.('[data-advent-day]');
    if (!tile || !section.contains(tile) || tile.disabled) return;
    selected=Number(tile.dataset.adventDay);
    lastState='';render();
  };
  section.addEventListener('click',onClick);
  const controller={
    update(snapshot,{wallet=null,fresh=false}={}) {
      const sameWallet=wallet===lastWallet;
      if (!sameWallet){selected=null;lastState='';lastWallet=wallet;}
      if (sameWallet && fresh && latest?.wallet===wallet && snapshot?.wallet===wallet && latest.monthKey===snapshot.monthKey) {
        const newlySaved=snapshot.checkedDates.filter(date=>!latest.checkedDates.includes(date)).at(-1);
        if (newlySaved) selected=Number(newlySaved.slice(-2));
      }
      latest=snapshot;latestWallet=wallet;latestFresh=Boolean(fresh);
      render();
    },
    destroy(){section.removeEventListener('click',onClick);section.remove();card.removeAttribute('data-advent-visible');},
  };
  return controller;
}

