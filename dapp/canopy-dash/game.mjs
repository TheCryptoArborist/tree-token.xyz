
'use strict';
import {badgeShelf, badges} from './badges.mjs';
import {boardSize as size, createMaze, step, directions, roundLengthMs} from './rules.mjs';
const unit=52;
const el=id=>document.getElementById(id), board=el('board'), ctx=board.getContext('2d');
let maze, running=false, end, lastAction, day;
let christmas;
let clearedRankedRun;
let rankedRun=false, rankedSeq=0, pendingMove=false;
const heroIcon = new Image();
heroIcon.src = './portrait.webp';
heroIcon.onload = () => { if (maze) draw(); };
const meter = el('meter');
function setTime(left) {
 const seconds = Math.max(0, Math.min(30, left / 1000));
 el('clock').textContent = (Math.ceil(seconds * 10) / 10).toFixed(1);
 meter.style.transform = 'scaleX(' + seconds / 30 + ')';
 meter.style.backgroundColor = seconds <= 5 ? 'var(--amber)' : 'var(--green)';
}
function applySeason(roundDay) {
 const december = roundDay.slice(5, 7) === '12';
 if (december === christmas) return;
 christmas = december;
 document.documentElement.classList.toggle('christmas', christmas);
 el('season').textContent=christmas?'Christmas Grove':'Daily competition';
 el('grove').textContent=christmas?'Christmas grove':'Daily grove';
 el('regularLegend').textContent = christmas ? 'Ornament +10' : 'Acorn +10';
 el('goldLegend').textContent = christmas ? 'Star +30' : 'Gold +30';
 board.setAttribute('aria-label', christmas ? 'Christmas maze with ornaments and gold stars. Your player is the purple Tree Hero.' : 'Acorn maze. Your player is the purple Tree Hero.');
 el('heading').textContent = christmas ? 'Christmas grove' : 'Into the grove';
 el('caption').textContent = christmas ? 'Collect all 24 ornaments and stars before the 30 seconds are up.' : 'Collect all 24 acorns before the 30 seconds are up.';
}
function setup(roundDay=new Date().toISOString().slice(0,10)){
 day=roundDay;applySeason(day);maze=createMaze(day);lastAction=-Infinity;
 el('remaining').textContent=String(maze.nuts.size);el('score').textContent='0';setTime(roundLengthMs);draw();
}
const key=(x,y)=>y*size+x;
function oval(x,y,a,b,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,a,b,0,0,Math.PI*2);ctx.fill()}
function drawDecoration(cx, cy, gold) {
 oval(cx, cy + 13, 10, 3, '#88a9aa');
 if (gold) {
   ctx.beginPath();
   for (let point = 0; point < 10; point++) {
     const angle = -Math.PI / 2 + point * Math.PI / 5;
     const radius = point % 2 ? 7 : 16;
     const x = cx + Math.cos(angle) * radius, y = cy + Math.sin(angle) * radius;
     if (point === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
   }
   ctx.closePath(); ctx.fillStyle = '#ffcf51'; ctx.fill();
   ctx.strokeStyle = '#80500c'; ctx.lineWidth = 2; ctx.stroke();
   oval(cx - 2, cy - 3, 2, 3, '#fff4b5');
 } else {
   oval(cx, cy + 2, 12, 12, '#74152e');
   oval(cx, cy + 1, 10, 10, '#cb2f4d');
   ctx.fillStyle = '#856423'; ctx.fillRect(cx - 4, cy - 13, 8, 5);
   oval(cx - 4, cy - 3, 2.5, 3, '#ffe3d6');
 }
}
function drawSantaHat(cx, cy) {
 ctx.fillStyle = '#b72545'; ctx.beginPath();
 ctx.moveTo(cx - 14, cy - 10); ctx.quadraticCurveTo(cx - 3, cy - 31, cx + 16, cy - 17);
 ctx.lineTo(cx + 10, cy - 15); ctx.lineTo(cx + 11, cy - 10); ctx.fill();
 oval(cx - 1, cy - 10, 13, 3.5, '#fff7e9'); oval(cx + 16, cy - 16, 3.4, 3.4, '#fff7e9');
}
function draw(){
 const {pos,tiles,gates,nuts,phase}=maze;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const p=key(x,y),cx=x*unit+26,cy=y*unit+26;ctx.fillStyle=christmas?((x+y)%2?'#c2d8d7':'#cfdfdc'):(x+y)%2?'#8a9278':'#929980';ctx.fillRect(x*unit,y*unit,unit,unit);
 if(!tiles[p]&&gates.get(p)!==phase){
 ctx.fillStyle='#123526';ctx.fillRect(x*unit,y*unit,unit,unit);for(let i=0;i<8;i++){let sx=((x*17+y*9+i*13)%42)-21,sy=((y*11+x*7+i*19)%42)-21;oval(cx+sx,cy+sy,7,4,['#26523a','#346445','#40734a'][i%3])}
 if(christmas){oval(cx-11,cy-17,12,3,'#bed5ca');oval(cx+9,cy-18,9,2,'#deede2')}
 if(gates.has(p))for(const [a,b] of [[-9,-5],[1,7],[10,-8]])oval(cx+a,cy+b,4,4,christmas?'#ff6480':'#f4b8ed');
 }else if(gates.has(p)){for(const n of [-15,15])oval(cx+n,cy,3,3,'#614e69')}
 if(gates.has(p)){
   const closed = gates.get(p)!==phase;
   ctx.fillStyle = '#3e3025';
   ctx.fillRect(cx-18,cy-3,5,13); ctx.fillRect(cx+13,cy-3,5,13);
   ctx.fillStyle = '#ffe4a4';
   ctx.fillRect(cx-18,cy-5,5,4); ctx.fillRect(cx+13,cy-5,5,4);
   if(closed){ctx.fillRect(cx-15,cy,30,4)}
 }
 if(christmas && nuts.has(p))drawDecoration(cx,cy,nuts.get(p)===30);
 else if(nuts.has(p)){const gold=nuts.get(p)===30;oval(cx,cy+13,10,3,'#6d705c');oval(cx,cy+3,11,13,gold?'#ffd84b':'#ce8848');oval(cx,cy-4,13,6,gold?'#8b561b':'#583421');ctx.fillStyle='#51432a';ctx.fillRect(cx+1,cy-13,4,7);oval(cx+5,cy-13,4,2,'#41734b');if(gold)oval(cx-3,cy+3,2,4,'#fff3aa')}
 }
 const cx=(pos%size)*unit+26,cy=Math.floor(pos/size)*unit+26;oval(cx,cy+15,16,4,'#697260');
 oval(cx,cy,20,20,'#192b23');oval(cx,cy,18.2,18.2,'#c5e64c');
 ctx.save();ctx.beginPath();ctx.arc(cx,cy,16.3,0,Math.PI*2);ctx.clip();
 if(heroIcon.complete && heroIcon.naturalWidth) ctx.drawImage(heroIcon,cx-17,cy-17,34,34);
 else oval(cx,cy,16,16,'#7041c3');
 ctx.restore();
 if(christmas)drawSantaHat(cx,cy);
}
function finish(){
 const cleared = maze.nuts.size === 0;
 const wasRanked = rankedRun;
 const points = maze.points;
 running = rankedRun = false;
 clearInput();
 setTime(cleared ? roundLengthMs - maze.scoreAt : 0);
 el('swipeTip').hidden = true;
 el('cover').classList.toggle('cleared', cleared);
 el('heading').textContent = cleared ? (christmas ? 'Tree-mendous job!' : 'Grove cleared!') : 'Time’s up!';
 const result = cleared
   ? '24 of 24 collected · ' + points + ' points · ' + (maze.scoreAt / 1000).toFixed(1) + 's'
   : points + ' points · ' + (24 - maze.nuts.size) + ' of 24 collected';
 let message;
 if(wasRanked){
   if(cleared)clearedRankedRun = {key:rankedRoundKey(reviewState), points};
   message = cleared ? 'Ranked score recorded.' : 'Ranked run complete.';
 }else{
   let best = points;
   try{
     const key = 'canopy-dash-practice-' + day;
     best = Math.max(points, Number(localStorage.getItem(key)) || 0);
     localStorage.setItem(key, String(best));
   }catch{}
   message = 'Practice best: ' + best + '.';
 }
 el('caption').textContent = result + '. ' + message;
 el('status').textContent = el('heading').textContent + ' ' + el('caption').textContent;
 el('cover').hidden = false;
 el('go').textContent = 'Free practice';
 el('mode').textContent = wasRanked ? 'Ranked result' : 'Practice result';
 renderActions();
 el('heading').focus({preventScroll:true});
 if(localReview || liveWallet?.walletReady())refreshReview().catch(showReviewError);
}
function rankedRoundKey(state){
 return state?.run ? [state.day, state.wallet, state.run.started].join('/') : null;
}
function tick(){if(!running)return;const left=end-performance.now();if(left<=0){setTime(0);if(!rankedRun||!pendingMove||left < -2000){finish();return}}setTime(left);requestAnimationFrame(tick)}
function action(i){if(!running)return;const now=performance.now();if(now>=end){if(!rankedRun||!pendingMove)finish();return}if(now-lastAction<85)return;
 if(rankedRun){
  if(i!==4){const [dx,dy]=directions[i];const next=maze.pos+dx+size*dy;if(!maze.tiles[next]&&maze.gates.get(next)!==maze.phase)return;}
  sendRankedMove(i);return;
 }
 if(step(maze,i,roundLengthMs-(end-now))){lastAction=now;paintMove(i)}
}
function paintMove(direction){
 if(direction===4)el('status').textContent='Hedges shifted.';
 el('score').textContent=String(maze.points);el('remaining').textContent=String(maze.nuts.size);draw();
 if(running && maze.nuts.size===0)finish();
}
function startPractice(){
 if(startingRanked||running)return;
 clearInput();setup();el('cover').hidden=true;running=true;end=performance.now()+roundLengthMs;
 el('status').textContent='Practice in progress.';el('mode').textContent='Free practice';renderActions();focusBoard();tick();
}
function focusBoard(){
 board.scrollIntoView({block:'center',behavior:'instant'});board.focus({preventScroll:true});
}
el('go').onclick=el('entryPractice').onclick=startPractice;
document.querySelectorAll('[data-dir]').forEach(b=>b.onclick=()=>action(Number(b.dataset.dir)));el('shift').onclick=()=>action(4);
const directionsByKey = new Map([
 ['w',0], ['arrowup',0], ['d',1], ['arrowright',1],
 ['s',2], ['arrowdown',2], ['a',3], ['arrowleft',3]
]);
const heldKeys = new Map();
let swipe;
let queuedSwipe;
let pendingShift = false;
let padButtonDown = false;
const moveInterval = 110;
let lastMoveAt = -Infinity;
function clearInput() {
 heldKeys.clear();
 swipe = queuedSwipe = undefined;
 pendingShift = false;
 lastMoveAt = -Infinity;
}
window.addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', clearInput);
document.addEventListener('keyup', event => heldKeys.delete(event.key.toLowerCase()));
document.addEventListener('keydown', event => {
 if (!running || event.ctrlKey || event.altKey || event.metaKey) return;
 const key = event.key.toLowerCase();
 if (key !== ' ' && !directionsByKey.has(key)) return;
 event.preventDefault();
 if (event.repeat) return;
 if (key === ' ') pendingShift = true;
 else {
  heldKeys.set(key, directionsByKey.get(key));
  moveIfReady(directionsByKey.get(key), performance.now());
 }
});
function moveIfReady(direction, now) {
 if (now - lastMoveAt < moveInterval || now - lastAction < 85) return;
 action(direction);
 lastMoveAt = now;
 return true;
}
function controllerDirection(pad) {
 for (const [direction, button] of [12,15,13,14].entries()) {
  if (pad.buttons[button]?.pressed) return direction;
 }
 const [x=0, y=0] = pad.axes;
 if (Math.max(Math.abs(x), Math.abs(y)) < 0.4) return undefined;
 if (Math.abs(x) > Math.abs(y)) return x > 0 ? 1 : 3;
 return y > 0 ? 2 : 0;
}
const padHelp = el('padHelp');
const connectHint = padHelp.textContent;
let padReadAllowed = typeof navigator.getGamepads === 'function';
function readInput() {
 let pad;
 let detected = false;
 if (padReadAllowed) {
  try {
   const devices = Array.from(navigator.getGamepads()).filter(device => device?.connected);
   detected = devices.length > 0;
   pad = devices.find(device => device.mapping === 'standard');
  } catch { padReadAllowed = false; }
 }
 const hint = !padReadAllowed ? 'Controller access is unavailable here. Open the game directly in a compatible browser.'
  : pad ? 'Controller ready · D-pad or left stick to move · A / ✕ to start, switch shortcuts, or replay.'
  : detected ? 'Controller detected. Select its standard gamepad mode to play.'
  : connectHint;
 if (padHelp.textContent !== hint) padHelp.textContent = hint;
 const pressed = Boolean(pad?.buttons[0]?.pressed);
 if (!document.hidden && document.hasFocus()) {
  if (pressed && !padButtonDown) {
   if (running) pendingShift = true;
   else el('go').click();
  }
  const now = performance.now();
  if (running && pendingShift && now - lastAction >= 85) {
   action(4);
   pendingShift = false;
  } else if (running) {
   if (queuedSwipe && now > queuedSwipe.expires) queuedSwipe = undefined;
   const direction = queuedSwipe?.direction ?? swipe?.direction ?? Array.from(heldKeys.values()).at(-1) ?? (pad && controllerDirection(pad));
   if (direction !== undefined && !(rankedRun && pendingMove)) {
    if (moveIfReady(direction, now)) queuedSwipe = undefined;
   }
  }
 }
 padButtonDown = pressed;
 requestAnimationFrame(readInput);
}
requestAnimationFrame(readInput);
board.addEventListener('pointerdown', event => {
 if (!running || swipe || !event.isPrimary || event.button !== 0) return;
 board.setPointerCapture(event.pointerId);
 swipe = {id:event.pointerId, x:event.clientX, y:event.clientY, direction:undefined};
});

function steer(event) {
 if (!running || swipe?.id !== event.pointerId) return;
 const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
 if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
 const direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
 swipe.x = event.clientX;
 swipe.y = event.clientY;
 if (direction === swipe.direction) return;
 swipe.direction = direction;
 const now = performance.now();
 if (!(rankedRun && pendingMove) && moveIfReady(direction, now)) queuedSwipe = undefined;
 else queuedSwipe = {direction, expires:now + 220};
}

board.addEventListener('pointermove', steer);
board.addEventListener('pointerup', event => {
 if (event.pointerId !== swipe?.id) return;
 steer(event);
 swipe = undefined;
});
function cancelSwipe(event) {
 if (event.pointerId === swipe?.id) swipe = queuedSwipe = undefined;
}
board.addEventListener('pointercancel', cancelSwipe);
board.addEventListener('lostpointercapture', cancelSwipe);
setup();

const localReview=document.documentElement.hasAttribute('data-local-review');
let liveWallet, drawWallet;
let startingRanked=false;
let entriesEnabled=localReview;
const syncBadges = badgeShelf(el('dash-badges'));
let sharePrize;
function drawBoard(board, date, wallet, prize) {
  sharePrize = prize?.label ? {day:date, label:prize.label} : null;
  const label = prize?.label ?? '50,000 TREE';
  document.querySelector('.prize strong').textContent = label;
  el('leaderNote').textContent = date + ' UTC · ' + (board.length ? 'Top ' + board.length + ' ranked scores' : 'No completed ranked runs yet.');
  el('leaders').replaceChildren(...board.map(row => {
    const li = document.createElement('li'), points = document.createElement('strong');
    const label = row.wallet === wallet ? 'You' : row.wallet.slice(0, 7) + '…' + row.wallet.slice(-5);
    li.title = row.wallet;
    points.textContent = row.score + ' pts';
    li.append(label, points);
    return li;
  }));
}
const firstRankedStart = Date.parse('2026-12-09T00:00:00Z');
const utcDayMs = 86400000;
let serverOffset = 0;
let countdownDeadline;
function refreshRoundData() {
  if (document.hidden || practicePreview) return;
  if ((localReview || liveWallet?.walletReady()) && !running && !startingRanked) {
    void refreshReview().catch(showReviewError);
  } else if (!localReview) {
    void refreshBoard();
  }
}
function updateRoundClock() {
  const now = Date.now() + serverOffset;
  const beforeLaunch = now < firstRankedStart;
  const deadline = beforeLaunch ? firstRankedStart : (Math.floor(now / utcDayMs) + 1) * utcDayMs;
  const remaining = deadline - now;
  const total = Math.ceil(remaining / 1000);
  const time = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
  const clock = el('roundClock');
  if (clock.textContent !== time) clock.textContent = time;
  const label = beforeLaunch ? 'First ranked round opens in' : 'Daily round ends in';
  if (el('roundClockLabel').textContent !== label) el('roundClockLabel').textContent = label;
  const note = !beforeLaunch && remaining <= roundLengthMs
    ? 'Entries closed for this round' : 'Daily reset at midnight UTC';
  if (el('roundClockNote').textContent !== note) el('roundClockNote').textContent = note;
  clock.parentElement.classList.toggle('closing', !beforeLaunch && remaining <= 3600000);
  const rolledOver = countdownDeadline !== undefined && deadline !== countdownDeadline;
  countdownDeadline = deadline;
  if (rolledOver) {
    showPurchaseProgress(null);
    refreshRoundData();
  }
  return rolledOver;
}
let boardRequest = 0;
async function refreshBoard() {
  const ticket = ++boardRequest;
  try {
    const response = await fetch('/api/canopy-dash?action=leaderboard', {cache:'no-store', signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw Error();
    const data = await response.json();
    if (ticket === boardRequest) {
      const serverTime = Date.parse(response.headers.get('Date'));
      if (Number.isFinite(serverTime) && new Date(serverTime).toISOString().slice(0, 10) === data.day) {
        serverOffset = serverTime - Date.now();
        updateRoundClock();
      }
      drawBoard(data.board, data.day, reviewState?.wallet, data.prize);
    }
  } catch {
    if (ticket === boardRequest) {
      document.querySelector('.prize strong').textContent = 'Prize unavailable';
      el('leaders').replaceChildren();
      el('leaderNote').textContent = 'Daily scores are temporarily unavailable. Retrying shortly.';
    }
  }
}
let reviewState;
async function api(name,input={}) {
  if(liveWallet)return liveWallet.request(name,input);
  const response=await fetch('/api/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'Review unavailable.');
  return result;
}
function showReviewError(error){
  el('entryState').textContent=error.message;
  showPurchaseProgress(null);
}
function showPurchaseProgress(state) {
  const note = el('nextRunCost');
  let message = '';
  if (state && liveWallet?.walletReady() && entriesEnabled && state.open &&
      state.day === new Date(Date.now()+serverOffset).toISOString().slice(0,10)) {
    const {runsEarned, purchaseCents} = state;
    if (runsEarned === 3) {
      message = 'All 3 runs unlocked today.';
    } else if (state.scanRetry || state.nextCursor) {
      message = 'Checking today’s purchases…';
    } else if (Number.isInteger(runsEarned) && runsEarned >= 0 && runsEarned < 3 &&
               Number.isSafeInteger(purchaseCents) && purchaseCents >= 0) {
      const nextRun = runsEarned + 1;
      const centsNeeded = nextRun * 500 - purchaseCents;
      if (centsNeeded > 0) message = '$'+(centsNeeded / 100).toFixed(2)+' more to unlock run '+nextRun+'.';
    }
  }
  if (note.textContent !== message) note.textContent = message;
  note.hidden = !message;
}
function syncRanked(state){
  setup(state.day);
  for(const m of state.run.moves)step(maze,m.direction,m.at);
  rankedSeq=state.run.moves.length;
  paintMove(-1);
  if(running)setTime(state.run.started+roundLengthMs-state.now);
}
function displayReview(state){
  reviewState=state;
  if (Number.isFinite(state.now)) serverOffset = state.now - Date.now();
  updateRoundClock();
  drawWallet?.(state);
  showPurchaseProgress(state);
  const left=state.run?state.run.started+roundLengthMs-state.now:0;
  const own=state.board.find(row=>row.wallet===state.wallet);
  const cleared = Boolean(state.run && rankedRoundKey(state) === clearedRankedRun?.key);
  const score = own?.score ?? state.myScore ?? (cleared ? clearedRankedRun.points : 0);
  el('entryState').textContent=state.run?(left>0 && !cleared?'Ranked run in progress.':'Ranked score recorded: '+score+' points.') :
    state.open===false?'Ranked entries are closed for this UTC round.':state.eligible?'$5 purchase verified. Your ranked run is ready.':state.scanRetry?'The purchase check is delayed. We’ll retry automatically.':state.nextCursor?'Checking earlier purchases from this UTC round…':'Watching your wallet for a TREE purchase of $5 or more.';
  if (Number.isInteger(state.runsEarned)) {
    const progress = state.runsRemaining+' available · '+state.runsUsed+' played · '+state.runsEarned+' earned.';
    const best = state.myScore == null ? '' : ' Best today: '+state.myScore+' points.';
    el('entryState').textContent = (state.open ? 'Ranked runs: ' : 'Ranked entries closed. Runs: ')+progress+best;
  }
  renderActions();
  el('smallBuy').disabled=el('fullBuy').disabled=!!state.run;
  ++boardRequest;
  drawBoard(state.board, state.day, state.wallet, state.prize);
  if (liveWallet) syncBadges(state.wallet, Boolean(state.run && left <= 0));
  if(liveWallet){
    const p=state.previous;
    el('previous').textContent=p.day+' UTC · '+(p.winner?'Winner '+p.winner.slice(0,8)+'… · '+p.state:p.state==='empty'?'No qualifying score.':p.state==='open'?'Calculating winner.':'No result.');
  }else{
  const leaders=state.previous.leaders;
  el('previous').textContent=state.previous.day+' UTC · '+(leaders.length===1?'Simulated 50,000 TREE winner: '+leaders[0].wallet.slice(0,8):leaders.length?'Exact tie. Prize pending tiebreak.':'No winning score.');
  }
}
function resumeRanked(state){
  clearInput();syncRanked(state);rankedRun=true;running=true;
  if(maze.nuts.size===0){finish();return;}
  end=performance.now()+Math.max(0,state.run.started+roundLengthMs-state.now);
  el('cover').hidden=true;el('mode').textContent='Ranked run';renderActions();focusBoard();
  el('status').textContent='Ranked run in progress.';
  tick();
}
async function refreshReview(){
  const state=liveWallet ? await liveWallet.refreshEligibility(entriesEnabled) : await api('status');
  if(liveWallet && !liveWallet.walletReady())return state;
  displayReview(state);
  if(!running && state.run && state.run.points!==320 && rankedRoundKey(state)!==clearedRankedRun?.key && state.now<state.run.started+roundLengthMs)resumeRanked(state);
  return state;
}
async function sendRankedMove(direction){
  if(pendingMove)return;
  pendingMove=true;
  try{
    const key=rankedRoundKey(reviewState);
    const result=await api('move',{day,attempt:reviewState.run.attempt ?? 1,seq:rankedSeq+1,direction});
    if(key!==rankedRoundKey(reviewState))return;
    if(!rankedRun)return;
    rankedSeq++;
    step(maze,direction,result.at);
    lastAction=performance.now();paintMove(direction);
  }catch(error){
    // A lost response can mean the move landed. Restore the server sequence.
    try{const state=await api('status');if(rankedRun && state.day===day && state.run)syncRanked(state);}
    catch{showReviewError(error);}
  }finally{pendingMove=false;}
}
function canStartRanked() {
  if (!entriesEnabled || !reviewState?.open || !reviewState.eligible) return false;
  const run = reviewState.run;
  if (!run) return true;
  return reviewState.runsRemaining > 0 && (run.points === 320 || Date.now()+serverOffset >= run.started+roundLengthMs);
}
function recordedScore() {
  if (!reviewState?.run || (!localReview && !liveWallet?.walletReady())) return null;
  if (reviewState.myScore != null && reviewState.runsEarned != null) return reviewState.myScore;
  const cleared = rankedRoundKey(reviewState) === clearedRankedRun?.key;
  if (!cleared && Date.now()+serverOffset < reviewState.run.started+roundLengthMs) return null;
  return reviewState.myScore ?? reviewState.board.find(row=>row.wallet===reviewState.wallet)?.score ?? (cleared ? clearedRankedRun.points : 0);
}
function renderActions() {
  const signed = localReview || liveWallet?.walletReady();
  const score = recordedScore();
  const locked = running || startingRanked;
  const canStart = canStartRanked();
  const label = canStart && reviewState.runsUsed ? 'Start ranked run '+(reviewState.runsUsed+1) :
    score!==null && !canStart ? 'Share my score' : 'Start ranked run';
  const unavailable = locked || (!canStart && score===null);
  el('shareBest').hidden = !signed || score===null || !canStart;
  el('shareBest').disabled = locked;
  el('connectDash').hidden = !liveWallet;
  el('connectDash').classList.toggle('primary', !signed);
  el('ranked').hidden = !signed || (!entriesEnabled && score===null);
  el('ranked').textContent=label;el('ranked').disabled=unavailable;
  el('boardStart').hidden = !entriesEnabled && score===null;
  el('boardStart').disabled = signed ? unavailable : locked;
  el('boardStart').textContent = signed ? label : 'Connect wallet to play ranked';
  el('entryPractice').disabled=el('go').disabled=locked;
}
const contestUrl = 'https://tree-token.xyz/dapp/canopy-dash/';
const baseCard = new Image();
baseCard.src = './canopy-dash-share.jpg';
let shareVersion = 0;
let cardUrl;

async function renderShareCard(scoreLine, prizeLine) {
  await baseCard.decode();
  const canvas = document.createElement('canvas');
  canvas.width = baseCard.naturalWidth;
  canvas.height = baseCard.naturalHeight + (scoreLine ? 154 : 92);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#10251c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(baseCard, 0, 0);
  ctx.fillStyle = '#ffd36c';
  ctx.font = 'bold 40px system-ui';
  ctx.fillText(prizeLine, 47, 690, 1106);
  if (scoreLine) {
    ctx.fillStyle = '#e6fff0';
    ctx.fillText(scoreLine, 47, 750, 1106);
  }
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw Error('Image unavailable');
  return new File([blob], scoreLine ? 'Canopy-Dash-Score.png' : 'Canopy-Dash.png', {type:'image/png'});
}

async function share(score=null) {
  const version = ++shareVersion;
  const earned = score === null ? null : badges.filter(b => score >= b.points).at(-1);
  const scoreLine = score === null ? '' : score+' points'+(earned?' · '+earned.name:'');
  const caption = score === null ? 'Play Canopy Dash!' : 'I scored '+score+' points in Canopy Dash'+(earned?' and earned '+earned.name:'')+'! Can you beat my run?';
  const sheet = el('share');
  const art = el('shareArt');
  const download = el('downloadArt');
  const x = el('x');
  const native = el('nativeShare');
  el('shareHeading').textContent = score === null ? 'Share Canopy Dash' : 'Share my score';
  el('copyMsg').textContent = '';
  el('xSteps').hidden = true;
  el('shareText').textContent = 'Checking today’s prize…';
  x.disabled = true;
  native.hidden = true;
  el('tg').removeAttribute('href');
  download.href = baseCard.src;
  download.download = 'Canopy-Dash.jpg';
  art.src = baseCard.src;
  art.height = 630;
  art.alt = baseCardAlt;
  sheet.showModal();
  const today = new Date(Date.now() + serverOffset).toISOString().slice(0,10);
  if (sharePrize?.day !== today) await refreshBoard();
  if (version !== shareVersion) return;
  const prize = sharePrize?.day === today ? sharePrize.label : null;
  const prizeLine = prize ? 'Daily ranked prize · '+prize : 'See today’s ranked prize in Win Crypto';
  const text = caption+' Buy $5 or more of TREE to unlock your ranked run. Every $5 earns a run, up to 3 per day. Your best score counts. '+(prize?'Today’s highest score wins '+prize+'.':'See today’s prize in Win Crypto.');
  el('shareText').textContent = text;
  // Some share composers decode percent escapes but leave form-encoded spaces as "+".
  const params = `text=${encodeURIComponent(text)}&url=${encodeURIComponent(contestUrl)}`;
  el('openX').href = 'https://x.com/intent/tweet?' + params;
  el('tg').href = 'https://t.me/share/url?' + params;
  let file;
  try {
    file = await renderShareCard(scoreLine,prizeLine);
    if (version !== shareVersion) return;
    cardUrl = URL.createObjectURL(file);
    art.src = download.href = cardUrl;
    art.height = scoreLine ? 784 : 722;
    art.alt = [baseCardAlt,prizeLine,scoreLine].filter(Boolean).join(' ');
    download.download = file.name;
  } catch {
    if (version !== shareVersion) return;
  }
  const shareData = file && {title:'Canopy Dash',text,url:contestUrl,files:[file]};
  native.hidden = !(shareData && navigator.share && navigator.canShare?.(shareData));
  native.onclick = async () => {
    try { await navigator.share(shareData); }
    catch (error) {
      if (error.name !== 'AbortError') el('copyMsg').textContent = 'Download the image to attach it in your app.';
    }
  };
  x.disabled = false;
  x.onclick = async () => {
    const steps = el('xSteps');
    steps.hidden = false;
    const note = el('xNote');
    note.textContent = 'Download the image, open the X draft, and attach it with the photo button.';
    if (file && window.ClipboardItem && navigator.clipboard?.write) {
      try {
        await navigator.clipboard.write([new ClipboardItem({'image/png':file})]);
        if (version !== shareVersion) return;
        note.textContent = 'Image copied. Open the X draft and paste the image into your post.';
      } catch { /* The download link works without clipboard permission. */ }
    }
    if (version === shareVersion) el('openX').focus();
  };
}
const baseCardAlt = el('shareArt').alt;
el('share').addEventListener('close', () => {
  ++shareVersion;
  if (cardUrl) URL.revokeObjectURL(cardUrl);
  cardUrl = null;
});
el('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(contestUrl);
    el('copyMsg').textContent = 'Contest link copied.';
  } catch { el('copyMsg').textContent = contestUrl; }
};
el('contest').onclick=()=>share();
el('shareBest').onclick=()=>share(recordedScore());
el('closeShare').onclick=()=>el('share').close();
el('boardStart').onclick=()=>{if(!localReview&&!liveWallet?.walletReady())el('connectDash').click();else el('ranked').click();};
function enableRanked(){
  el('reviewBuys').hidden=!localReview;renderActions();
  if(localReview)for(const [id,cents] of [['smallBuy',499],['fullBuy',500]])el(id).onclick=async()=>{
    try{displayReview(await api('buy',{cents}));}catch(error){showReviewError(error);}
  };
  el('ranked').onclick=async()=>{
    if(running||startingRanked)return;
    const score=recordedScore();
    if(!canStartRanked()){
      if(score!==null)await share(score);
      return;
    }
    startingRanked=true;renderActions();
    try{const state=await api('start',{day:reviewState.day,attempt:(reviewState.runsUsed ?? 0)+1});displayReview(state);if(state.run.points!==320 && state.now<state.run.started+roundLengthMs)resumeRanked(state);}
    catch(error){showReviewError(error);}
    finally{startingRanked=false;renderActions();}
  };
  if(localReview)refreshReview().catch(showReviewError);
  setInterval(()=>{if((localReview||liveWallet?.walletReady())&&!document.hidden&&!running&&!startingRanked)refreshReview().catch(showReviewError);},15000);
}

const practicePreview = document.documentElement.hasAttribute('data-practice-preview');
if (practicePreview) document.querySelector('.prize').hidden = true;
if(localReview)enableRanked();
else if(['tree-token.xyz','www.tree-token.xyz'].includes(location.hostname)){
  async function loadChallenge(){
    const response=await fetch('/api/canopy-dash?action=config',{cache:'no-store'});
    if(!response.ok)throw Error('Configuration unavailable');
    const config=await response.json();
    if(!config.entries&&!config.claims){el('entryState').textContent='Practice is open. Ranked entry and prize claims are currently closed.';return;}
    entriesEnabled=config.entries;
    liveWallet=await import('./ranked-wallet.mjs');
    const reset=()=>{
      if(rankedRun){rankedRun=false;running=false;clearInput();el('cover').hidden=false;setup();}
      reviewState=null;showPurchaseProgress(null);syncBadges(null);void refreshBoard();el('ranked').disabled=true;el('previous').textContent='';
      el('prizes').replaceChildren();el('connectDash').textContent='Connect Sui wallet';
      el('entryState').textContent='Connect your wallet to check purchases and prizes.';renderActions();
    };
    drawWallet=liveWallet.mount({config,refresh:refreshReview,display:displayReview,reset,onError:showReviewError});
    reset();enableRanked();
  }
  loadChallenge().catch(()=>{el('entryState').textContent='Ranked entry is temporarily unavailable. Free practice is open.';});
} else {el('entryState').textContent='Ranked entry is available on tree-token.xyz.';}

if (!localReview && !practicePreview) {
  void refreshBoard();
  setInterval(() => { if (!document.hidden && !running && !liveWallet?.walletReady()) void refreshBoard(); }, 15000);
}

updateRoundClock();
setInterval(updateRoundClock, 1000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !updateRoundClock()) refreshRoundData();
});

// Enable the static controls once their handlers and game state are ready.
el('contest').disabled = false;
el('entryPractice').disabled = el('go').disabled = false;
