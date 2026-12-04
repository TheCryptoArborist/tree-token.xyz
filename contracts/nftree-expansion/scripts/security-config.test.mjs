import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {encodeSecurityConfiguration as encode} from './security-config.mjs';
const addr=n=>'0x'+n.toString(16).padStart(64,'0');
const policy={library:addr(1),executor:addr(2),maxMessageSize:'10000',send:{minConfirmations:'5',requiredDvns:[addr(3),addr(4)]},receive:{minConfirmations:'20',requiredDvns:[addr(3),addr(4)]}};
const input={library:addr(1),executor:addr(2),maxMessageSize:'10000',send:{confirmations:'5',requiredDvns:[addr(4),addr(3)]},receive:{confirmations:'20',requiredDvns:[addr(3),addr(4)]}};
const copy=x=>structuredClone(x);
// Independent reference encoding from the pinned Move layouts (little-endian BCS).
const u64=n=>{const b=Buffer.alloc(8);b.writeBigUInt64LE(BigInt(n));return b;};
const bytes=x=>Buffer.from(x.slice(2),'hex');
const uleb=n=>{const out=[];do{let b=n&127;n>>>=7;if(n)b|=128;out.push(b);}while(n);return Buffer.from(out);};
const vec=b=>Buffer.concat([uleb(b.length),b]);
const uln=n=>Buffer.concat([Buffer.from([0,0,0]),u64(n),Buffer.from([2]),bytes(addr(3)),bytes(addr(4)),Buffer.from([0,0])]);
test('matches independent pinned-layout bytes and Move configuration commitment',()=>{
 const out=encode(input,policy),exec=Buffer.concat([u64(10000),bytes(addr(2))]),send=uln(5),receive=uln(20);
 assert.deepEqual(out.calls.map(c=>c.bytes),[exec,send,receive].map(b=>'0x'+b.toString('hex')));
 const expected='0x'+createHash('sha256').update(Buffer.concat([bytes(addr(1)),vec(exec),vec(send),vec(receive)])).digest('hex');assert.equal(out.configHash,expected);
 assert.equal(out.liveVerified,false);assert.equal(out.transactionBuilt,false);
 assert.equal(out.decoded.send.use_default_confirmations,false);assert.deepEqual(out.decoded.send.uln_config.optional_dvns,[]);
});
const invalids={
 'unapproved executor':x=>x.executor=addr(9),'unapproved library':x=>x.library=addr(9),
 'send confirmations too low':x=>x.send.confirmations='4','receive confirmations too low':x=>x.receive.confirmations='19',
 'unsafe number representation':x=>x.send.confirmations=5,'overflow':x=>x.send.confirmations='18446744073709551616',
 'zero confirmations':x=>x.receive.confirmations='0','noncanonical integer':x=>x.maxMessageSize='01000',
 'message too small':x=>x.maxMessageSize='305','message too large':x=>x.maxMessageSize='10001',
 'duplicate DVN':x=>x.send.requiredDvns=[addr(3),addr(3)],'zero DVN':x=>x.send.requiredDvns=[addr(0),addr(4)],
 'single verifier':x=>x.send.requiredDvns=[addr(3)],'unapproved DVN':x=>x.send.requiredDvns=[addr(3),addr(9)],
 'short address':x=>x.library='0x1','inherited defaults':x=>x.send.use_default_confirmations=true,
 'optional quorum not supported':x=>x.receive.optionalDvns=[addr(9)],'unknown top level':x=>x.approved=true,
 'missing field':x=>delete x.receive,
};
for(const [name,change]of Object.entries(invalids))test('rejects '+name,()=>{const x=copy(input);change(x);assert.throws(()=>encode(x,policy));});
test('policy itself must be explicit, nonzero and multi-verifier',()=>{
 for(const change of [p=>p.send.minConfirmations='0',p=>p.receive.requiredDvns=[addr(3)],p=>p.executor=addr(0),p=>p.extra=true]){const p=copy(policy);change(p);assert.throws(()=>encode(input,p));}
});
test('normalization is deterministic and direction/config changes alter commitment',()=>{
 const out=encode(input,policy);const x=copy(input);x.send.requiredDvns.reverse();assert.equal(encode(x,policy).configHash,out.configHash);
 x.send.confirmations='6';assert.notEqual(encode(x,policy).configHash,out.configHash);
 x.send.confirmations='18446744073709551615';assert.equal(encode(x,policy).decoded.send.uln_config.confirmations,x.send.confirmations);
});
