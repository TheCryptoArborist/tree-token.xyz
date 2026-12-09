import { PGlite } from '../vendor/arcade-monthly/node_modules/@electric-sql/pglite/dist/index.js';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createDashHandler } from '../netlify/canopy-functions/canopy-dash.mjs';
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import { createMaze, step } from '../dapp/canopy-dash/rules.mjs';
import test from 'node:test';
test('a signed wallet accumulates purchases, plays up to three ranked runs, and claims its best result', async () => {
  const db = new PGlite();
  await db.exec(
    'create schema private;create role anon;create role authenticated;create role service_role;create table private.tree_knowledge_trial_rounds(round_id text,prize_amount_raw bigint,state text);create table private.tree_knowledge_trial_awards(round_id text);create table private.tree_raffle_verified_buys(tx_digest text,buyer text,qualifies boolean,qualifying_usd_cents bigint,finalized_at timestamptz);',
  );
  for (const migration of [
    '20261208131739_canopy_dash_ranked.sql', '20261208135105_canopy_dash_scores.sql',
    '20261208234012_canopy_dash_future_prizes.sql','20261209042154_canopy_dash_multi_run.sql',
  ]) {
    await db.exec(await readFile(new URL('../supabase/migrations/'+migration, import.meta.url),'utf8'));
  }
  const store = async (op, token, arg = {}) =>
    (
      await db.query('select public.canopy_dash_player_v1($1,$2,$3::jsonb) as v', [
        op,
        token,
        JSON.stringify(arg),
      ])
    ).rows[0].v;
  const keeper = async (op, arg = {}) =>
    (await db.query('select public.canopy_dash_keeper_v1($1,$2::jsonb) as v', [op, JSON.stringify(arg)]))
      .rows[0].v;
  const key = Ed25519Keypair.generate(),
    wallet = key.toSuiAddress(),
    other = Ed25519Keypair.generate();
  let digest = '4'.repeat(44),
    origin = 'https://tree-token.xyz';
  let cents = 499,
    claimDay,
    claimAmount = '50000000000',
    cookie = '';
  const handler = createDashHandler({
    env: {
      TREE_RAFFLE_SUPABASE_URL: 'test',
      TREE_RAFFLE_SUPABASE_SECRET_KEY: 'key',
      CANOPY_DASH_RANKED_ENABLED: 'true',
      CANOPY_DASH_CLAIMS_ENABLED: 'true',
    },
    store,
    recent: async (_wallet, _day, cursor) => cursor === 'older' ? { digests: [digest], nextCursor: null } : { digests: [], nextCursor: 'older' },
    quote: async () => 100000000n,
    buy: async () => ({
      buyer: wallet,
      txDigest: digest,
      finalizedAt: new Date(Date.now() - 1000).toISOString(),
      suiSpentRaw: String(cents * 10000000),
    }),
    claim: async () => ({
      sender: wallet,
      digest,
      effects: { status: 'success' },
      events: [
        {
          type: '0xf732666a9e373afc1058229a9d6c46cd58ad401471e0c55362b0accca54ae00e::prize_pool::PrizeClaimed<0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE>',
          json: {
            winner: wallet,
            amount: claimAmount,
            draw_id: Buffer.from('canopy-dash:' + claimDay + ':award').toString('base64'),
          },
        },
      ],
    }),
  });
  async function post(op, arg = {}, expect = 200) {
    const r = await handler(
      new Request(origin + '/api/canopy-dash?action=' + op, {
        method: 'POST',
        headers: { origin, cookie },
        body: JSON.stringify({ wallet, ...arg }),
      }),
    );
    const data = await r.json();
    assert.equal(r.status, expect, op + ' ' + JSON.stringify(data));
    if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
    return data;
  }
  const ch = await post('challenge');
  const bytes = new TextEncoder().encode(ch.message);
  await post('login', { ...ch, ...(await other.signPersonalMessage(bytes)) }, 422);
  const signed = await key.signPersonalMessage(bytes);
  await post('login', { ...ch, ...signed });
  await post('login', { ...ch, ...signed }, 422);
  await post('start', {}, 422);
  assert.equal((await post('receipt', { digest })).runsEarned, 0);
  digest = '5'.repeat(44);
  cents = 1;
  assert.equal((await post('receipt', { digest })).eligible, true);
  await keeper('open', { availableRaw: '49999999999' });
  assert.equal((await post('status')).open, false);
  await db.exec("insert into private.tree_knowledge_trial_rounds values('prior',50000000000,'scored')");
  await keeper('open', { availableRaw: '98000000000' });
  assert.equal((await post('status')).open, false);
  await db.exec("insert into private.tree_knowledge_trial_awards values('prior')");
  await keeper('open', { availableRaw: '50000000000' });
  await db.exec('delete from private.canopy_dash_receipts');
  const page = await post('scan');
  assert.equal(page.eligible, false);
  assert.equal(page.nextCursor, 'older');
  cents = 499;
  assert.equal((await post('scan', { cursor: page.nextCursor, day: page.day })).eligible, false);
  await post('start', {}, 422);
  cents = 1;
  digest = '6'.repeat(44);
  assert.equal((await post('scan', { cursor: page.nextCursor, day: page.day })).eligible, true);
  let state = await post('start');
  assert(state.open && state.run);
  assert.equal((await post('start')).run.started, state.run.started);
  assert.equal((await db.query('select count(*) as n from private.canopy_dash_runs where wallet=$1 and day=$2',[wallet,state.day])).rows[0].n, 1);
  await post('move', { day: state.day, seq: 1, direction: 4, wallet: other.toSuiAddress() }, 422);
  const maze = createMaze(state.day);
  const dir = [0, 1, 2, 3].find((d) => step(maze, d, 100));
  const move = await post('move', { day: state.day, seq: 1, direction: dir });
  assert.deepEqual(await post('move', { day: state.day, seq: 1, direction: dir }), move);
  await db.exec('update private.canopy_dash_runs set started=started-31000');
  await post('move', { day: state.day, seq: 2, direction: 4 }, 422);
  assert.equal((await post('status')).runsUsed,1);
  // An indexed receipt also seen by the scanner contributes only once.
  await db.query('insert into private.tree_raffle_verified_buys values($1,$2,false,1,now())',[digest,wallet]);
  assert.equal((await post('status')).purchaseCents,500);
  digest='7'.repeat(44); cents=499;
  assert.equal((await post('receipt',{digest})).runsEarned,1);
  digest='8'.repeat(44); cents=1;
  assert.equal((await post('scan',{cursor:'older',day:state.day})).runsEarned,2);
  await db.exec('update private.canopy_dash_runs set points=200,score_at=1000 where attempt=1');
  const second = await post('start',{day:state.day,attempt:2});
  assert.equal(second.myScore,200);
  assert.equal(second.run.attempt,2);
  assert.equal((await post('start',{day:state.day,attempt:2})).runsUsed,2);
  digest='9'.repeat(44); cents=499;
  assert.equal((await post('receipt',{digest})).runsEarned,2);
  digest='A'.repeat(44); cents=1;
  assert.equal((await post('receipt',{digest})).runsEarned,3);
  await post('start',{day:state.day,attempt:3},422);
  await post('move',{day:state.day,seq:2,direction:4,attempt:1},422);
  await db.exec('update private.canopy_dash_runs set started=started-31000, points=20,score_at=500 where attempt=2');
  const third=await post('start',{day:state.day,attempt:3});
  assert.equal(third.runsRemaining,0);
  assert.equal(third.myScore,200);
  assert.deepEqual(third.board,[{wallet,score:200}]);
  assert.equal((await post('start',{day:state.day,attempt:2})).runsUsed,3);
  digest='B'.repeat(44); cents=5000;
  assert.equal((await post('receipt',{digest})).runsEarned,3);
  await post('start',{day:state.day,attempt:4},422);
  await post('start',{day:'2000-01-01',attempt:3},422);
  const nextDayWallet = other.toSuiAddress();
  const secondToken = 'f'.repeat(64);
  const otherPlayer = (op,arg={}) => store(op,secondToken,{wallet:nextDayWallet,...arg});
  await otherPlayer('session',{nonce:'single-transaction'});
  const previousDay = new Date(Date.now()-86400000).toISOString();
  await db.query('insert into private.canopy_dash_receipts values($1,$2,$3,5000)', ['yesterday',nextDayWallet,previousDay]);
  assert.equal((await otherPlayer('status')).runsEarned,0);
  assert.equal((await otherPlayer('receipt',{digest:'single-buy',finalized:new Date().toISOString(),cents:1500})).runsEarned,3);
  await db.exec('update private.canopy_dash_runs set points=320, score_at=800 where attempt=3');
  assert.equal((await post('status')).myScore,320);
  assert.deepEqual((await db.query('select public.canopy_dash_scores_v1(null) as s')).rows[0].s.board,[{wallet,score:320}]);
  await db.exec("insert into private.canopy_dash_rounds(day) values((now() at time zone 'UTC')::date-1);");
  await db.query(
    "insert into private.canopy_dash_runs(day,wallet,receipt,started,points,score_at) values ((now() at time zone 'UTC')::date-1,$1,'prior1',3000,30,500),((now() at time zone 'UTC')::date-1,$2,'prior2',4000,30,500)",
    [wallet, other.toSuiAddress()],
  );
  await db.query("insert into private.canopy_dash_runs(day,wallet,attempt,receipt,started,points,score_at) values ((now() at time zone 'UTC')::date-1,$1,2,'prior1',4000,10,200)",[wallet]);
  const a = await keeper('next');
  claimDay = a.day;
  assert.equal(a.wallet, wallet);
  assert.equal(a.amountRaw, '50000000000');
  assert.deepEqual(await keeper('next'), a);
  await keeper('registered', { day: a.day, winner: a.wallet, commitment: a.ledgerCommitment, digest });
  assert.equal((await post('status')).awards.length, 1);
  claimAmount = '49999999999';
  await post('claimed', { day: claimDay, digest }, 422);
  claimAmount = '50000000000';
  assert.equal((await post('claimed', { day: claimDay, digest })).awards[0].state, 'claimed');
  assert.equal((await post('claimed', { day: claimDay, digest })).awards[0].state, 'claimed');
  await post('logout');
  await post('login', { ...ch, ...signed }, 422);
  await db.exec('set role anon');
  await assert.rejects(keeper('open', { availableRaw: '50000000000' }), /permission denied/);
  await db.close();
});

import { settleCanopyDash } from '../keeper/canopy-dash-awards.mjs';
test('settlement resumes after registration without sending a duplicate transaction', async () => {
  const award = {
    day: '2026-12-01',
    wallet: '0x' + '5'.repeat(64),
    totalTickets: '1',
    amountRaw: '50000000000',
    onchainDrawId: 'canopy-dash:2026-12-01:award',
    ledgerCommitment: 'f'.repeat(64),
  };
  let registered = false,
    firstCommit = true,
    settlements = 0,
    record;
  const digest = '7'.repeat(44);
  const deps = {
    rpc: async (op, arg) => {
      if (op === 'next') return award;
      if (op === 'terms') return {tokenType:award.tokenType, day:award.day};
      if (op === 'registered') {
        if (firstCommit) {
          firstCommit = false;
          throw Error('Database offline');
        }
        record = arg;
      }
    },
    chain: {
      executeDraw: async () => ({ winningTicket: '0', winnerRegistered: registered, digest }),
      registerWinner: async () => {
        settlements++;
        registered = true;
        return { digest, winner: award.wallet, amountRaw: award.amountRaw };
      },
    },
    verify: async (d, a) => {
      assert.equal(d, digest);
      assert.equal(a.wallet, award.wallet);
    },
    available: async () => '250000000000',
  };
  await assert.rejects(settleCanopyDash(deps), /Database offline/);
  await settleCanopyDash(deps);
  assert.equal(settlements, 1);
  assert.equal(record.winner, award.wallet);
  assert.equal(record.digest, digest);
});
