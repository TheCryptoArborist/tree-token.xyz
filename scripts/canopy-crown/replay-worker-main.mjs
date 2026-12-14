// Private child entry point. Input already bounded by parent; revalidate in child.
import {inspectInputSequence} from './replay-input-sequence.mjs';
import {fixture} from '../../tests/helpers/canopy-combat-fixture.mjs';
import {createR25InputProbe} from '../../treeforce89/frontend/tournament/r25-input-probe.mjs';
import {applyOrderedInputProbe} from '../../treeforce89/frontend/tournament/ordered-input-probe.mjs';
import {bindR25Terminal} from '../../treeforce89/frontend/tournament/r25-terminal.mjs';
import {createFixedScheduler} from '../../treeforce89/frontend/tournament/fixed-scheduler.mjs';
import {BASE_ENGINE} from './game-runtime.mjs';
let bytes=0;const chunks=[];
for await(const chunk of process.stdin){bytes+=chunk.length;if(bytes>17*1024*1024)throw Error('Worker input limit');chunks.push(chunk);}
const {ticket,envelope}=JSON.parse(Buffer.concat(chunks));
const checked=inspectInputSequence(Buffer.from(JSON.stringify(envelope)),{ticket});
if(!checked.valid){console.log(JSON.stringify(checked));process.exit(0);}
const input=createR25InputProbe();let f;
f=fixture({seed:ticket.seed,inputHarness:{...input,dispatch:events=>applyOrderedInputProbe(f.s,input.dispatch,events)}});
const terminal=bindR25Terminal(f.p,{runId:ticket.runId,eventId:ticket.eventId,build:BASE_ENGINE,seed:ticket.seed});
let index=0;
const scheduler=createFixedScheduler({step(frame){const events=[];while(index<envelope.inputs.length&&envelope.inputs[index].tick===frame.tick)events.push(envelope.inputs[index++].event);f.p.stepRecordedFrame(frame,events);return !f.p.halted;}});
try{
 while(!scheduler.stopped&&scheduler.tick<envelope.ticks)scheduler.replay(Math.min(600,envelope.ticks-scheduler.tick));
 const reason=!terminal.report?'terminal-not-reached':scheduler.tick!==envelope.ticks||index!==envelope.inputs.length?'first-terminal-mismatch':null;
 console.log(JSON.stringify(reason?{valid:false,reason}:{valid:true,trusted:false,reviewOnly:true,terminalTick:scheduler.tick,result:terminal.report.result}));
}finally{f.p.close();}
