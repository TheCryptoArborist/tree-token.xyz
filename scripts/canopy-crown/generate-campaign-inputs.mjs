// Local test pilot only. Uses the original input callbacks; never changes game state.
// Rapid full-width touch moves are deliberately synthetic, not human-play evidence.
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {fixture} from '../../tests/helpers/canopy-combat-fixture.mjs';
import {createR25InputProbe} from '../../treeforce89/frontend/tournament/r25-input-probe.mjs';
import {bindR25Terminal} from '../../treeforce89/frontend/tournament/r25-terminal.mjs';
import {BASE_ENGINE} from './game-runtime.mjs';

const input=createR25InputProbe(),{p,s}=fixture({inputHarness:input});
const terminal=bindR25Terminal(p,{runId:'12345678-abcd-4abc-8abc-123456789abc',eventId:'canopy-crown-89-2026-12',build:BASE_ENGINE,seed:123});
const records=[];
try{
 for(let tick=1;tick<=40000&&!p.halted;tick++){
  const events=[];
  const pointer=(action,id,device,x)=>({type:'pointer',action,id,device,x,y:460,button:0});
  if(tick%6===1)events.push(pointer('down',0,'mouse',240));
  if(tick%6===2)events.push(pointer('up',0,'mouse',240));
  const targets=s.enemies.getChildren().filter(e=>e.active&&e.y<440);
  const target=targets.sort((a,b)=>Math.abs(a.x-s.player.x)-Math.abs(b.x-s.player.x))[0];
  let goal=target?target.x:240;
  const pickup=s.pickups.getChildren().find(e=>e.y>300);if(pickup)goal=pickup.x;
  let x=s.player.x,score=Infinity;
  const threats=[...s.bullets.getChildren(),...s.enemies.getChildren().filter(e=>e.y>300)];
  for(let candidate=Math.max(35,s.player.x-410);candidate<=Math.min(445,s.player.x+410);candidate+=1){
   let cost=Math.abs(candidate-goal);
   for(const b of threats){
    const vy=b.body?.velocity.y||0,vx=b.body?.velocity.x||0;
    let time=vy>0?(460-b.y)/vy:0;
    if(time< -0.15||time>0.7)continue;time=Math.max(0,time);
    const dx=Math.abs(candidate-(b.x+vx*time));
    cost+=2000*Math.exp(-dx*dx/800)/(0.1+time);
   }
   if(cost<score){x=candidate;score=cost;}
  }
  events.push(pointer('down',1,'touch',s.player.x),pointer('move',1,'touch',x),pointer('up',1,'touch',x));
  records.push(...events.map(event=>({tick,event})));p.step(events);
 }
 if(terminal.report?.result.terminal!=='campaign-complete')throw Error('Pilot did not complete campaign');
 const file=process.argv[2]||'release/canopy-fixed-probe/campaign-inputs.json.gz';
 fs.mkdirSync(new URL('../../release/canopy-fixed-probe/',import.meta.url),{recursive:true});
 fs.writeFileSync(file,gzipSync(JSON.stringify(records),{mtime:0}));
 console.log(JSON.stringify({file,tick:p.tick,inputs:records.length,result:terminal.report.result}));
}finally{p.close();}
