import test from 'node:test';import assert from 'node:assert/strict';
import {signOutHere} from '../production/canopy-crown-preview/wallet-signin.mjs';
import {ARCADE_SESSION_KEY} from '../production/canopy-crown-preview/arcade-session.mjs';
const token='b'.repeat(64);
function store(){const values=new Map([[ARCADE_SESSION_KEY,JSON.stringify({token})],['unrelated','keep']]);return {getItem:k=>values.get(k),removeItem:k=>values.delete(k)};}
test('sign out clears both shared stores immediately, invalidates pending requests and revokes once',async()=>{
 const storage=store(),legacyStorage=store();let invalidated=false,cleared=false,calls=0;
 const result=await signOutHere({storage,legacyStorage,sessionClient:{invalidate(){invalidated=true}},onSignedOut(){cleared=true},fetchImpl:async(url,options)=>{
  calls++;assert(invalidated&&cleared);assert.equal(storage.getItem(ARCADE_SESSION_KEY),undefined);assert.equal(legacyStorage.getItem(ARCADE_SESSION_KEY),undefined);
  assert.equal(url,'/api/arcade-growth?action=logout');assert.equal(options.headers.Authorization,'Bearer '+token);assert.equal(options.body,'{}');return Response.json({status:'ok'});
 }});
 assert.equal(calls,1);assert.equal(result.revoked,true);assert.equal(storage.getItem('unrelated'),'keep');
});
test('network failure never restores a signed-out session',async()=>{
 const storage=store();const result=await signOutHere({storage,sessionClient:{invalidate(){}},fetchImpl:async()=>{throw Error('offline')}});
 assert.equal(result.revoked,false);assert.equal(storage.getItem(ARCADE_SESSION_KEY),undefined);
});
test('storage removal failure is reported rather than claiming sign-out completed',async()=>{
 await assert.rejects(signOutHere({storage:{getItem(){return null},removeItem(){throw Error('blocked')}},sessionClient:{invalidate(){}}}),/could not clear/);
});
