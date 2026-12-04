import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCrownSelectionStore,resolveCrownSelection} from '../scripts/canopy-crown/profile-selection.mjs';
import {REWARDS} from '../scripts/canopy-crown/domain.mjs';
const wallet='0x'+'a'.repeat(64), other='0x'+'b'.repeat(64),id='canopy-crown-89-2026-12';
const view={id,me:{wallet,rewards:Object.entries(REWARDS).map(([key,r])=>({...r,key,id:key,eventId:id,wallet,status:'granted'}))}};
function memory(){const data=new Map();return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};}
test('earned frame and badge equip independently and restore through a new client',()=>{
 const storage=memory(),client=createCrownSelectionStore(storage);
 client.save(view,wallet,{frame:'contenderFrame',badge:'championBadge'});
 const restored=createCrownSelectionStore(storage).read(view,wallet);
 assert.equal(restored.frame.id,'contenderFrame');assert.equal(restored.badge.id,'championBadge');
 assert.equal(client.read({...view,me:{wallet:other,rewards:[]}},other).badge,null);
 client.save(view,wallet,{frame:'',badge:''});assert.equal(client.read(view,wallet).badge,null);
});
test('forged preferences, wrong slots, revoked awards and substituted assets cannot unlock rewards',()=>{
 assert.equal(resolveCrownSelection(view,wallet,{frame:'championBadge',badge:'invented'}).frame,null);
 const forged={...view,me:{wallet,rewards:view.me.rewards.map(g=>({...g,asset:'https://untrusted.example/art.svg'}))}};
 assert.equal(resolveCrownSelection(forged,wallet,{badge:'championBadge'}).badge,null);
 const revoked={...view,me:{wallet,rewards:view.me.rewards.map(g=>({...g,status:'revoked'}))}};
 assert.equal(resolveCrownSelection(revoked,wallet,{badge:'championBadge'}).badge,null);
 assert.equal(resolveCrownSelection(view,other,{badge:'championBadge'}).badge,null);
});
test('corrupt or unavailable storage fails safely without inventing ownership',()=>{
 const c=createCrownSelectionStore({getItem:()=>'{',setItem:()=>{throw Error('quota');}});
 assert.equal(c.read(view,wallet).badge,null);
 const selected=c.save(view,wallet,{badge:'contenderBadge'});assert.equal(selected.saved,false);assert.equal(selected.badge.id,'contenderBadge');
});
