// Candidate browser transport. Recorded controls are claims until server verification.
export function createAttemptRecorder(ticket) {
 const {runId,eventId,packageSha256,seed}=ticket||{};
 if(!/^[a-f0-9-]{36}$/.test(runId||'')||eventId!=='canopy-crown-89-2026-12'||!/^[a-f0-9]{64}$/.test(packageSha256||'')||!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('Attempt ticket required');
 const inputs=[];let last=0,count=0,bytesUsed=512,closed=false,failed=false;
 const fail=message=>{failed=true;throw Error(message);};
 return Object.freeze({
  record(row){
   if(closed||failed)throw Error('Recorder unavailable');
   if(!Number.isSafeInteger(row?.tick)||row.tick<1||row.tick>216000||row.tick<last)fail('Invalid input tick');
   count=row.tick===last?count+1:1;last=row.tick;
   if(count>16||inputs.length>=100000)fail('Input budget exceeded');
   const copy=structuredClone(row);
   const size=new TextEncoder().encode(JSON.stringify(copy)).length;
   if(size>2048)fail('Input too large');
   bytesUsed+=size+1;if(bytesUsed>16777216)fail('Recording too large');
   inputs.push(copy);
  },
  async finish({ticks,score}){
   if(closed||failed)throw Error('Recorder unavailable');closed=true;
   if(!Number.isSafeInteger(ticks)||ticks<1||ticks>216000||last>ticks||!Number.isSafeInteger(score)||score<0)fail('Invalid terminal result');
   const bytes=new TextEncoder().encode(JSON.stringify({protocol:'canopy-ordered-input-candidate-1',runId,eventId,packageSha256,seed,ticks,inputs}));
   if(bytes.length>16777216)fail('Recording too large');
   const compressed=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
   if(compressed.length>1048576)fail('Compressed recording too large');
   let binary='';for(let i=0;i<compressed.length;i+=8192)binary+=String.fromCharCode(...compressed.subarray(i,i+8192));
   return Object.freeze({encoding:'gzip-base64',claimedScore:score,payload:btoa(binary)});
  }
 });
}
