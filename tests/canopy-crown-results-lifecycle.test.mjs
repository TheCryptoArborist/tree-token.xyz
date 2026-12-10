import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '../vendor/arcade-events/node_modules/@electric-sql/pglite/dist/index.js';
import { initialState, transition, rankings, BUILD } from '../scripts/canopy-crown/domain.mjs';

// Synthetic validation/payment facts exercise results/storage, not live chain or replay acceptance.
test('persisted results lifecycle: test decisions cannot finalize; ties, disqualification and immutable payout snapshot', async () => {
  const db = new PGlite();
  const admin = '0x' + 'c'.repeat(64), alice = '0x' + 'a'.repeat(64), bob = '0x' + 'b'.repeat(64);
  const hash = 'f'.repeat(64);
  let now = Date.parse('2026-12-07T18:00:00Z'), serial = 0;
  try {
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
    for (const path of ['tests/fixtures/arcade-monthly/growth.sql', 'supabase/migrations/20261111172957_arcade_event_foundation.sql', 'supabase/migrations/20261111222359_arcade_event_usdc_terms.sql', 'docs/canopy-crown/schema-candidate.sql']) {
      await db.exec(fs.readFileSync(path, 'utf8'));
    }
    await db.query('insert into private.arcade_event_organizers(wallet) values($1)', [admin]);
    await db.exec('set role service_role');
    const read = async () => (await db.query('select public.canopy_crown_read_v1() as state')).rows[0].state || initialState();
    const commit = async (before, result, actor, action) => db.query('select public.canopy_crown_commit_v1($1,$2,$3,$4,$5)', [before.version, JSON.stringify(result.state), JSON.stringify(result.receipts), actor, action]);
    const act = async (action, body = {}, ctx = {}) => {
      const before = await read();
      const context = { wallet: admin, organizer: true, now: now++, id: 'fixture-' + ++serial, eligible: true, capabilityHash: hash, ...ctx };
      const result = transition(before, action, { expectedVersion: before.version, ...body }, context);
      await commit(before, result, context.wallet, action);
      return result.result;
    };
    for (const wallet of [alice, bob]) {
      const { intent } = await act('intent', {}, { wallet });
      const digest = 'd'.repeat(32) + intent.id;
      await act('confirm', { intentId: intent.id, digest }, { wallet, payment: { intentId: intent.id, digest, wallet, eventId: (await read()).id, paidAt: intent.createdAt } });
    }
    const runs = [];
    for (const wallet of [alice, bob]) {
      const { run } = await act('start', { build: BUILD.engine }, { wallet });
      await act('evidence', { runId: run.id, evidence: { synthetic: true } }, { wallet, evidenceHash: hash });
      runs.push(run);
    }
    let state = await read();
    // An approved rehearsal decision is never authoritative score validation.
    const rehearsal = structuredClone(state);
    rehearsal.runs[0].testReview = { decision: 'approved', reason: 'Replay matched', testOnly: true };
    assert.throws(() => transition(rehearsal, 'review', { runId: runs[0].id, decision: 'verified', reason: 'Reviewed result', expectedVersion: rehearsal.version }, { wallet: admin, organizer: true, now }), /authentic-evidence-required/);
    const end = Date.parse(state.endsAt) + 1;
    await assert.rejects(act('finalize', { reconciled: true }, { now: end }), /review-incomplete/);
    assert.equal((await read()).version, state.version);

    // Inject synthetic trusted-adapter facts solely into this disposable database.
    for (const run of state.runs) run.validation = { valid: true, eventId: state.id, runId: run.id, wallet: run.wallet, build: run.build, evidenceHash: hash, startingLives: 3, continues: 0, debug: false, terminal: 'game-over', score: 43099 };
    await db.query('update private.canopy_crown_state set state=$1::jsonb', [JSON.stringify(state)]);
    for (const run of runs) await act('review', { runId: run.id, decision: 'verified', reason: 'Synthetic validated result' });
    assert.deepEqual(rankings(await read()).map(r => r.wallet), [alice, bob]);
    await act('disqualify', { wallet: alice, reason: 'Synthetic eligibility failure' });
    assert.deepEqual(rankings(await read()).map(r => r.wallet), [bob]);
    await act('finalize', { reconciled: true }, { now: end });
    const final = await read();
    assert.equal(final.final.standings[0].wallet, bob);
    assert.equal(final.settlements.length, 1);
    assert.equal(final.settlements[0].amountUnits, '25000000');
    assert.equal(final.settlements[0].status, 'unpaid');
    for (const [action, body] of [['review', { runId: runs[1].id, decision: 'rejected', reason: 'Too late to change' }], ['disqualify', { wallet: bob, reason: 'Too late to change' }], ['finalize', { reconciled: true }]]) {
      await assert.rejects(act(action, body, { now: end + 1 }));
    }
    // SQL also refuses a stale caller or a post-finalization rewrite.
    const rewritten = { ...final, version: final.version + 1, final: null };
    await assert.rejects(commit({ version: final.version - 1 }, { state: rewritten, receipts: [] }, admin, 'review'), /version-conflict/);
    await assert.rejects(commit(final, { state: rewritten, receipts: [] }, admin, 'review'), /event-locked/);
    assert.deepEqual(await read(), final);
    const audits = (await db.query('select action from private.canopy_crown_audit order by version')).rows.map(r => r.action);
    assert.equal(audits.filter(a => a === 'finalize').length, 1);
    assert.equal(audits.filter(a => a === 'review').length, 2);
  } finally { await db.close(); }
});
