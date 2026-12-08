import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile, readdir} from 'node:fs/promises';
import {PGlite} from '../vendor/arcade-monthly/node_modules/@electric-sql/pglite/dist/index.js';

test('a funded first round opens at UTC midnight and admits one qualifying run per wallet', async () => {
  const db = new PGlite();
  const dir = new URL('../supabase/migrations/', import.meta.url);
  const files = await readdir(dir);
  const frozenTime = "current_setting('test.utc_now')::timestamptz";
  const wallet = '0x' + '3'.repeat(64), token = 'f'.repeat(64);
  const player = async (op, arg={}) => (await db.query(
    'select public.canopy_dash_player_v1($1,$2,$3) as state', [op, token, {wallet,...arg}]
  )).rows[0].state;
  const open = raw => db.query("select public.canopy_dash_keeper_v1('open',$1)", [{availableRaw:raw}]);
  try {
    await db.exec(`create schema private;create role anon;create role authenticated;create role service_role;
      create table private.tree_knowledge_trial_rounds(round_id text,prize_amount_raw bigint,state text);
      create table private.tree_knowledge_trial_awards(round_id text);
      create table private.tree_raffle_verified_buys(tx_digest text,buyer text,qualifies boolean,qualifying_usd_cents bigint,finalized_at timestamptz);
      set test.utc_now='2026-12-08T23:59:45Z';`);
    for (const name of ['canopy_dash_ranked.sql', 'canopy_dash_first_ranked_round.sql']) {
      const sql = await readFile(new URL(files.find(f=>f.endsWith(name)),dir), 'utf8');
      await db.exec(sql.replaceAll('clock_timestamp()', frozenTime));
    }
    await db.exec("alter table private.canopy_dash_rounds add check (day >= date '2026-12-09')");
    await player('session',{nonce:'cutover'});
    await open('49999999999');
    assert.equal((await db.query('select count(*) as n from private.canopy_dash_rounds')).rows[0].n, 0);
    await open('50000000000');
    assert.deepEqual((await db.query('select day::text from private.canopy_dash_rounds')).rows,[{day:'2026-12-09'}]);
    assert.equal((await player('status')).open,false);
    await db.exec("set test.utc_now='2026-12-09T00:00:05Z'");
    assert.equal((await player('status')).open,true);
    const purchase={finalized:'2026-12-09T00:00:01Z',digest:'5'.repeat(44)};
    await assert.rejects(player('receipt',{...purchase,cents:499}));
    await assert.rejects(player('start'));
    assert.equal((await player('receipt',{...purchase,cents:500})).eligible,true);
    const first=await player('start');
    assert.equal((await player('start')).run.started,first.run.started);
    assert.equal((await db.query('select count(*) as n from private.canopy_dash_runs')).rows[0].n,1);
    assert.equal((await db.query("select has_function_privilege('anon','public.canopy_dash_keeper_v1(text,jsonb)','EXECUTE') as allowed")).rows[0].allowed,false);
  } finally {await db.close();}
});
