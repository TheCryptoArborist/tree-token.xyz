import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStudioAccess} from '../scripts/canopy-crown/profile-studio-access.mjs';
import {REWARDS} from '../scripts/canopy-crown/domain.mjs';
const wallet='0x'+'a'.repeat(64), other='0x'+'b'.repeat(64), id='canopy-crown-89-2026-12';
function setup(){
 let session={version:1,wallet,token:'synthetic',expiresAt:200},state={wallet,signedIn:true},callback,fail=false,deferred=null,updates=[];
 const grant={...REWARDS.championBadge,id:'grant',key:'championBadge',wallet,eventId:id,status:'granted'};
 const view={localStorage:{getItem:()=>JSON.stringify(session)}};
 const client=createStudioAccess({view,now:()=>100,onChange:s=>updates.push(s),baseFactory:opts=>{callback=opts.onChange;return{get state(){return state;},allowed:()=>true,refresh:async()=>callback(state),signIn:async()=>{},destroy:()=>{}};},fetchImpl:async()=>{if(deferred)return deferred;if(fail)throw Error('offline');return Response.json({id,me:{wallet:session.wallet,rewards:[grant]}});}});
 return {client,updates,choice:{crownId:'grant',url:grant.asset},set fail(v){fail=v;},set deferred(v){deferred=v;},change(s){session=s;state={wallet:s?.wallet,signedIn:!!s};callback(state);}};
}
test('studio keeps normal choices, loads wallet rewards, refreshes exports and clears failures/sign-out',async()=>{
 const h=setup();await h.client.refresh();assert.equal(h.client.allowed(h.choice),true);assert.equal(h.client.allowed({name:'Tree Hero'}),true);
 await h.client.refresh();assert.equal(h.client.allowed(h.choice),true);
 h.fail=true;await h.client.refresh();assert.equal(h.client.allowed(h.choice),false);assert.match(h.client.state.crownMessage,/unavailable/);
 h.fail=false;await h.client.refresh();h.change(null);assert.equal(h.client.allowed(h.choice),false);assert.equal(h.client.state.crown.length,0);
});
test('late reply cannot unlock prior-wallet rewards after a switch or expiry',async()=>{
 const h=setup();await h.client.refresh();let resolve;h.deferred=new Promise(r=>resolve=r);const pending=h.client.refresh();await new Promise(r=>setImmediate(r));
 h.change({version:1,wallet:other,token:'new',expiresAt:200});assert.equal(h.client.allowed(h.choice),false);
 resolve(Response.json({id,me:{wallet,rewards:[]}}));await pending;assert.equal(h.client.allowed(h.choice),false);
 h.change({version:1,wallet,token:'old',expiresAt:50});assert.equal(h.client.allowed(h.choice),false);
});
