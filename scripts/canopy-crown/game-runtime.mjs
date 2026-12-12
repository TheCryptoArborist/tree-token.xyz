import {beginInputJournal,finishInputJournal} from "./input-journal.mjs";
// Isolated r25 tournament review runtime. Browser results are diagnostics, not proof.
export const BASE_ENGINE = '50eed561fed042484a650584432fbb546c616fc32592dc33b89fb888e418c75a';
export function validateTournamentOptions(options, search = '') {
  const ticket = options?.tournamentTicket;
  if (!ticket || ticket.build !== BASE_ENGINE || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(ticket.runId || '') ||
      ticket.eventId !== 'canopy-crown-89-2026-12' || !Number.isSafeInteger(ticket.seed) || ticket.seed < 0 || ticket.seed > 0xffffffff)
    throw Error('A matching tournament review ticket is required.');
  if (options.resumeRun || options.requestCheckout || options.homeOnly || options.initialScene !== 'game')
    throw Error('Tournament attempts must start fresh; continues are disabled.');
  const params = new URLSearchParams(search);
  if (['wave','debug','lab','walletDiagnostics'].some(key => params.has(key)))
    throw Error('Test entry and debug parameters are disabled in tournament mode.');
  if (typeof options.requestNewRun !== 'function' || typeof options.onTournamentEnd !== 'function')
    throw Error('Tournament lifecycle callbacks are required.');
  return Object.freeze({...ticket});
}
export function initTournamentScene(scene, data) {
  if (data?.resume) throw Error('Tournament continues are disabled.');
  const ticket = scene.game.registry.get('tournamentTicket');
  if (!ticket || scene.game.registry.get('tournamentStarted')) throw Error('A fresh ticket is required for each attempt.');
  scene.game.registry.set('tournamentStarted', true);
  beginInputJournal(scene,ticket);
  scene.resumeRun = undefined;
  scene.debug = false; scene.invincible = false; scene.hitboxes = false;
}
export function endTournamentRun(scene, cleared) {
  if (scene.game.registry.get('tournamentEnded')) return;
  scene.game.registry.set('tournamentEnded', true);
  scene.clearTouchState();
  const ticket = scene.game.registry.get('tournamentTicket');
  const result = {
    eventId: ticket.eventId, runId: ticket.runId, build: ticket.build, seed: ticket.seed,
    score: Math.round(scene.run.score), wave: scene.run.wave, kills: scene.run.kills,
    shotsFired: scene.run.shotsFired, shotsHit: scene.run.shotsHit,
    startingLives: 3, continues: 0, terminal: cleared ? 'campaign-complete' : 'game-over',
    trusted: false, reviewOnly: true,
  };
  scene.game.registry.get('onTournamentEnd')(result,finishInputJournal(scene));
  scene.scene.start('gameover', {result});
}
export function renderTournamentReport(scene, {result}) {
  const text = (y, value, size = 16, color = '#fff7df') => scene.add.text(240,y,value,{fontFamily:'monospace',fontSize:size+'px',color,align:'center',wordWrap:{width:400}}).setOrigin(.5);
  scene.add.rectangle(240,360,480,720,0x06110d);
  scene.add.rectangle(240,360,420,650,0x09170f).setStrokeStyle(2,0xf2c94c);
  text(76,'CANOPY CROWN ’89',25,'#f2c94c');
  text(122,result.terminal === 'campaign-complete' ? 'CANOPY SECURED' : 'ATTEMPT COMPLETE',18,'#65dc79');
  text(220,result.score.toLocaleString('en-US')+' POINTS',28);
  text(278,'Three starting lives · No continues',13);
  text(345,'GAMEPLAY REVIEW ONLY\nThis result is not a verified tournament score.',14,'#f2c94c');
  const status = text(560,'',12);
  let pending = false;
  const next = scene.add.rectangle(240,460,350,52,0x193a24).setStrokeStyle(2,0xf2c94c).setInteractive();
  text(460,'NEW FRESH ATTEMPT',17,'#f2c94c');
  next.on('pointerdown',async()=>{
    if(pending)return;pending=true;next.disableInteractive();status.setText('Checking entry and NFTree eligibility…');
    try {await scene.game.registry.get('requestNewRun')('game');}
    catch(error){status.setText(error.message);pending=false;next.setInteractive();}
  });
  text(640,'One entry fee · Fresh attempts only',12,'#b9c9b6');
}
