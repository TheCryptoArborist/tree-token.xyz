import {test} from 'node:test';import assert from 'node:assert/strict';
import {createSessionAccess} from '../scripts/canopy-crown/session-access.mjs';
import {createArcadeSessionClient,ARCADE_SESSION_KEY} from '../production/canopy-crown-preview/arcade-session.mjs';
const origin='https://tree-token.xyz',wallet='0x'+'a'.repeat(64),token='b'.repeat(64),now=Date.parse('2026-12-07T18:00:00Z');
test('server binds real session to origin/expiry and requires strict database organizer authorization',async()=>{
 let session={wallet,origin,expiresAt:new Date(now+10000).toISOString(),revoked:false},allowed=true;const calls=[];
 const access=createSessionAccess({clock:()=>now,rpc:async(name,args)=>{calls.push({name,args});return name==='arcade_growth_read_session_v1'?session:allowed;}});
 const request=new Request(origin,{headers:{authorization:'Bearer '+token}}),auth=await access.authenticate(request,origin);
 assert.equal(auth.wallet,wallet);assert.notEqual(calls[0].args.p_token_sha256,token);assert.equal(await access.isOrganizer(auth,origin),true);
 allowed={allowed:true};assert.equal(await access.isOrganizer(auth,origin),false);allowed=false;assert.equal(await access.isOrganizer(auth,origin),false);
 await assert.rejects(access.authenticate(new Request(origin,{headers:{authorization:'Bearer fixture-organizer'}}),origin),/invalid-session/);
 await assert.rejects(access.authenticate(request,'https://other.example'),/invalid-session/);
 for(const patch of [{revoked:true},{expiresAt:new Date(now).toISOString()},{wallet:'bad'}]){const before=session;session={...session,...patch};await assert.rejects(access.authenticate(request,origin),/invalid-session/);session=before;}
});
test('browser reuses signed session only for connected matching wallet and never erases shared storage',async()=>{
 let address=wallet,expiresAt=new Date(now+10000).toISOString();const sent=[];
 const storage={getItem:key=>{assert.equal(key,ARCADE_SESSION_KEY);return JSON.stringify({version:1,wallet,token,expiresAt})},removeItem(){assert.fail('must not erase shared sign-in')}};
 const client=createArcadeSessionClient({bridge:{getWalletState:()=>({connected:!!address,address})},storage,now:()=>now,fetchImpl:async(url,options)=>{sent.push(options);return Response.json({ok:true})}});
 await client.request('status');assert.equal(sent.at(-1).headers.Authorization,'Bearer '+token);
 address=null;assert.equal(client.session(),null);await assert.rejects(client.request('start',{}),/Sign in/);await client.request('status');assert.equal(sent.at(-1).headers.Authorization,undefined);
 address='0x'+'c'.repeat(64);assert.equal(client.session(),null);await client.request('status');assert.equal(sent.at(-1).headers.Authorization,undefined);
 address=wallet;assert(client.session());expiresAt=new Date(now).toISOString();assert.equal(client.session(),null);
 await client.request('evidence',{capability:'limited'});assert.equal(sent.at(-1).headers.Authorization,undefined);
});
test('wallet change during a request suppresses stale private response',async()=>{
 let address=wallet,resolve;const client=createArcadeSessionClient({bridge:{getWalletState:()=>({connected:true,address})},storage:{getItem:()=>JSON.stringify({version:1,wallet,token,expiresAt:new Date(now+10000).toISOString()})},now:()=>now,fetchImpl:()=>new Promise(r=>resolve=r)});
 const pending=client.request('status');address='0x'+'c'.repeat(64);client.invalidate();resolve(Response.json({organizer:{secret:'private'}}));assert.equal(await pending,null);
});
