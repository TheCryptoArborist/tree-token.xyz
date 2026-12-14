import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import fs from 'node:fs';
import vm from 'node:vm';
import {createInputJournal,beginInputJournal,observeFrame,observeInput,finishInputJournal,JOURNAL_PROTOCOL} from '../scripts/canopy-crown/input-journal.mjs';
import {createReplayValidator,evidenceDigest} from '../scripts/canopy-crown/replay-validation.mjs';
const ticket={runId:'run-1',eventId:'event',build:'base',seed:42,capability:'do-not-record',wallet:'do-not-record'};
test('journal preserves input order, mouse fire mode and precise clocks without identity secrets',()=>{
 const calls=[],events=new EventEmitter(),scene={events,time:{now:10.125},
  fire(mode){calls.push(mode);return 7;},prune(){return 8;},toggleAutoFire(){},togglePause(){},clearTouchState(){}};
 beginInputJournal(scene,ticket);
 assert.equal(scene.fire(true),7);assert.equal(scene.fire(),7);assert.equal(scene.prune(),8);
 observeInput(scene,'drag',[-37.75]);events.emit('preupdate',123.25,16.67);events.emit('postupdate',123.25,16.67);
 const journal=finishInputJournal(scene);
 assert.deepEqual(calls,[true,undefined]);assert.equal(journal.protocol,JOURNAL_PROTOCOL);assert.equal(journal.trusted,false);
 assert.deepEqual(journal.events.map(e=>e[1]),['fire','fire','prune','drag','preupdate','postupdate']);
 assert.deepEqual(journal.events[0],[0,'fire',10.125,[true]]);
 assert.equal(journal.events[3][3][0],-37.75);assert(!JSON.stringify(journal).includes('do-not-record'));
 events.emit('shutdown');assert.equal(events.listenerCount('preupdate'),0);assert.equal(events.listenerCount('postupdate'),0);
});
test('keyboard/gamepad capture excludes arbitrary keys and device identifiers; output is a copy',()=>{
 const scene={events:new EventEmitter(),time:{now:0},input:{keyboard:{keys:{37:{isDown:true},65:{isDown:true},66:{isDown:true}}}}};
 beginInputJournal(scene,ticket);
 observeFrame(scene,12.75,16.666,{id:'private-controller-name',axes:[-0.25,0],buttons:[{pressed:true,value:0.5}]});
 const journal=finishInputJournal(scene);const data=journal.events[0][3];
 assert.deepEqual(data[2],[1,0,1,0,0,0,0,0]);assert.deepEqual(data[4],[[-0.25,0],[[true,0.5]]]);
 assert(!JSON.stringify(journal).includes('private-controller-name'));
 journal.events[0][3][2][0]=0;assert.equal(finishInputJournal(scene).events[0][3][2][0],1);
});
test('capture bounds explicitly mark truncation and finish rejects further events',()=>{
 for(const limits of [{maxEvents:1},{maxBytes:30}]){
  const j=createInputJournal(ticket,limits);j.append('fire',0,[]);j.append('drag',1,[1,2,3,4,5]);
  const out=j.finish();assert.equal(out.complete,false);assert.equal(out.dropped,1);
  j.append('late',2,[]);assert.deepEqual(j.finish(),out);
 }
});
test('actual emitted touch handler preserves movement and actual update samples before controller processing',()=>{
 const source=fs.readFileSync('release/canopy-crown-playable/play/treeforce89/assets/arcade-review-r25.js','utf8');
 const marker='this.input.on(`pointermove`,',start=source.indexOf(marker)+marker.length,end=source.indexOf('),this.input.on(`pointerup`',start);
 const context={n:{Math:{Clamp:(x,lo,hi)=>Math.max(lo,Math.min(hi,x))}},observeInput};
 const scene={events:new EventEmitter(),time:{now:0},paused:false,dragging:true,dragPointerId:4,dragLast:50,player:{x:240}};
 beginInputJournal(scene,ticket);
 const handler=vm.runInNewContext('(function(){return '+source.slice(start,end)+'}).call(scene)',{...context,scene});
 handler({id:4,isDown:true,x:100,event:{preventDefault(){}}});assert.equal(scene.player.x,290);assert.equal(scene.dragLast,100);
 handler({id:4,isDown:true,x:1000,event:{preventDefault(){}}});assert.equal(scene.player.x,445);
 assert.deepEqual(finishInputJournal(scene).events.map(e=>e[3]),[[50],[900]]);
 assert(source.includes('i=(observeFrame(this,e,t,r),T(this,r));if(this.paused||i.pausePressed)return;'));
});
test('diagnostic journal cannot pass as authoritative replay input',async()=>{
 const journal=createInputJournal(ticket).finish();
 const result=await createReplayValidator()({id:ticket.runId},journal,evidenceDigest(journal));
 assert.equal(result.valid,false);
});
test('game page offers a local journal download without sending the journal to the parent score channel',async()=>{
 const source=fs.readFileSync('production/canopy-crown-preview/game-page.mjs','utf8');
 const start=source.indexOf('onTournamentEnd:')+'onTournamentEnd:'.length;
 const end=source.indexOf('\n   },',start)+5;
 const sent=[],blobs=[],download={hidden:true},notice={};
 const context={requestId:'request',activeRequest:'request',game:{registry:{get:()=>undefined}},notice,journalDownload:download,packageIdentity:{packageSha256:'package'},journalUrl:null,
  Blob:class{constructor(parts){blobs.push(parts)}},URL:{createObjectURL:()=> 'blob:local-journal'},send:(...args)=>sent.push(args)};
 const callback=vm.runInNewContext('('+source.slice(start,end)+')',context);
 const result={runId:'run-1',score:123,trusted:false};const journal=createInputJournal(ticket).finish();
 await callback(result,journal);
 assert.equal(download.hidden,false);assert.equal(download.href,'blob:local-journal');assert.equal(download.download,'canopy-input-run-1.json');
 assert.equal(JSON.parse(blobs[0][0]).packageIdentity.packageSha256,'package');
 assert.equal(sent.length,1);assert.equal(sent[0][0],'crown:result');assert.deepEqual(Object.keys(sent[0][1]),['result']);
 assert.equal(sent[0][1].result,result);
});
