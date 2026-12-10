import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '../vendor/arcade-events/node_modules/@electric-sql/pglite/dist/index.js';
import { initialState } from '../scripts/canopy-crown/domain.mjs';
import { createService } from '../scripts/canopy-crown/service.mjs';
import { verifyTransfer } from '../scripts/canopy-crown/payments.mjs';
import { TERMS } from '../scripts/arcade-events/core.mjs';

const admin = '0x' + 'c'.repeat(64), player = '0x' + 'a'.repeat(64), other = '0x' + 'b'.repeat(64);
const origin = 'https://tree-token.xyz', now = Date.parse('2026-12-15T18:00:00Z');
// All chain responses and lifecycle setup below are synthetic, in disposable local SQL.
for (const kind of ['prize', 'refund']) test(`${kind} records: verified transfer, invalid effects, duplicate receipt rollback, retry and reload`, async () => {
  const db = new PGlite();
  try {
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
    for (const path of ['tests/fixtures/arcade-monthly/growth.sql', 'supabase/migrations/20261111172957_arcade_event_foundation.sql', 'supabase/migrations/20261111222359_arcade_event_usdc_terms.sql', 'docs/canopy-crown/schema-candidate.sql']) await db.exec(fs.readFileSync(path, 'utf8'));
    await db.query('insert into private.arcade_event_organizers(wallet) values($1)', [admin]);
    const seed = initialState();
    seed.version = 1;
    seed.status = kind === 'prize' ? 'finalized' : 'cancelled';
    const finalizedAt = new Date(now - 10000).toISOString();
    if (kind === 'prize') seed.final = { finalizedAt, standings: [] }; else seed.cancelledAt = finalizedAt;
    seed.settlements = ['one','two'].map(id => ({ id, wallet: player, kind, amountUnits: kind === 'prize' ? '25000000' : '5000000', status: 'unpaid' }));
    await db.query('insert into private.canopy_crown_state(event_id,version,state) values($1,1,$2)', [seed.id, JSON.stringify(seed)]);
    await db.exec('set role service_role');
    const read = async () => (await db.query('select public.canopy_crown_read_v1() as state')).rows[0].state;
    const auditCount = async () => (await db.query('select count(*)::int as n from private.canopy_crown_audit')).rows[0].n;
    let patch = () => {}, authorized = true, revokeDuringLookup = false, expireDuringLookup = false, sessionWallet = admin;
    const deps = {
      origins: [origin], clock: () => now, capabilities: { payments: false, scoring: false, awards: false },
      authenticate: async () => ({ wallet: sessionWallet }), isOrganizer: async () => authorized,
      store: { read, commit: async (before, state, receipts, actor, action) => db.query('select public.canopy_crown_commit_v1($1,$2,$3,$4,$5)', [before.version, JSON.stringify(state), JSON.stringify(receipts), actor, action]) },
      verifySettlement: async (p, s, digest) => {
        const tx = { $kind: 'Transaction', Transaction: { status: { success: true }, digest, timestampMs: now - 1000, checkpoint: '123', transaction: { sender: s.recipient }, balanceChanges: [{ address: s.recipient, coinType: TERMS.coinType, amount: '-' + p.amountUnits }, { address: p.wallet, coinType: TERMS.coinType, amount: p.amountUnits }] } };
        patch(tx.Transaction);
        const paidAt = verifyTransfer(tx, { digest, sender: s.recipient, recipient: p.wallet, amountUnits: p.amountUnits, notBefore: Date.parse(s.final?.finalizedAt || s.cancelledAt), notAfter: now + 1, now });
        if (revokeDuringLookup) authorized = false;
        if (expireDuringLookup) sessionWallet = null;
        return { digest, wallet: p.wallet, amountUnits: p.amountUnits, paidAt };
      },
    };
    const service = createService(deps);
    const call = async (id = 'one', digest = 'd'.repeat(40), version) => service(new Request(origin + '/api/canopy-crown?action=settle', { method: 'POST', headers: { origin, authorization: 'Bearer synthetic', 'content-type': 'application/json' }, body: JSON.stringify({ obligationId: id, digest, expectedVersion: version ?? (await read()).version }) }));
    for (const mutate of [
      t => { t.balanceChanges[1].address = other; },
      t => { t.balanceChanges[1].amount = '1'; },
      t => { t.balanceChanges.forEach(c => c.coinType = 'wrong-asset'); },
      t => { t.transaction.sender = other; },
      t => { t.status.success = false; },
      t => { t.checkpoint = '0'; },
      t => { t.timestampMs = now - 20000; },
      t => { t.timestampMs = now + 1; },
      t => { t.digest = 'wrong'; },
    ]) {
      patch = mutate;
      assert.notEqual((await call()).status, 200);
      assert.deepEqual(await read(), seed);
      assert.equal(await auditCount(), 0);
    }
    patch = () => {};
    authorized = false;
    assert.equal((await call()).status, 403);
    authorized = true;
    revokeDuringLookup = true;
    assert.equal((await call()).status, 403, 'revocation during lookup must block saving');
    assert.deepEqual(await read(), seed);
    authorized = true;
    revokeDuringLookup = false;
    expireDuringLookup = true;
    assert.equal((await call()).status, 401, 'session expiry during lookup must block saving');
    assert.deepEqual(await read(), seed);
    expireDuringLookup = false;
    sessionWallet = admin;
    // Receipt already recorded for another purpose must roll back the entire settlement.
    await db.query('insert into private.canopy_crown_receipts(digest,event_id,kind) values($1,$2,$3)', ['e'.repeat(40), seed.id, 'entry']);
    assert.notEqual((await call('one', 'e'.repeat(40))).status, 200);
    assert.deepEqual(await read(), seed);
    assert.equal(await auditCount(), 0);
    assert.equal((await call()).status, 200);
    const paid = await read();
    assert.equal(paid.settlements[0].status, 'paid');
    assert.equal(paid.settlements[0].recordedBy, admin);
    assert.equal(await auditCount(), 1);
    assert.equal((await call()).status, 200);
    assert.deepEqual(await read(), paid);
    assert.equal(await auditCount(), 1);
    assert.notEqual((await call('two')).status, 200, 'one transaction cannot settle two obligations');
    assert.notEqual((await call('one', 'f'.repeat(40))).status, 200, 'paid record cannot be replaced');
    assert.notEqual((await call('two', 'f'.repeat(40), 1)).status, 200, 'stale write rejected');
    assert.deepEqual(await read(), paid);
    assert.equal((await call('two', 'f'.repeat(40))).status, 200);
    assert.equal(await auditCount(), 2);
    assert((await read()).settlements.every(p => p.status === 'paid'));
  } finally { await db.close(); }
});
