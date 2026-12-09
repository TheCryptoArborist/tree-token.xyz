import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {PGlite} from '../vendor/arcade-monthly/node_modules/@electric-sql/pglite/dist/index.js';
import {settleCanopyDash, availablePrizeRaw} from '../keeper/canopy-dash-awards.mjs';
import {verifyTreeRaffleClaimTransaction} from '../netlify/lib/tree-raffle-sui-draw.ts';

const pkg = '0xf732666a9e373afc1058229a9d6c46cd58ad401471e0c55362b0accca54ae00e';
test('all configured future assets reserve their own balance, settle and verify the exact claim', async () => {
  const db = new PGlite();
  const wallet = '0x' + '5'.repeat(64), digest = '7'.repeat(44);
  const one = async (sql, args=[]) => (await db.query(sql,args)).rows[0]?.v;
  const keeper = (op, arg={}) => one('select public.canopy_dash_keeper_v1($1,$2) v',[op,arg]);
  const scores = () => one('select public.canopy_dash_scores_v1() v');
  const schedule = (day,type,amount) => one('select public.canopy_dash_schedule_prize_v1($1,$2,$3) v',[day,type,amount]);
  try {
    await db.exec(`create schema private; create role anon; create role authenticated; create role service_role;
      create table private.tree_knowledge_trial_rounds(round_id text,prize_amount_raw bigint,state text);
      create table private.tree_knowledge_trial_awards(round_id text);
      create table private.tree_raffle_verified_buys(tx_digest text,buyer text,qualifies boolean,qualifying_usd_cents bigint,finalized_at timestamptz);
      set test.day='2026-12-09T12:00:00Z';`);
    for (const name of ['20261208131739_canopy_dash_ranked','20261208135105_canopy_dash_scores','20261208234012_canopy_dash_future_prizes','20261209000055_canopy_dash_usdc_prize']) {
      const sql = await readFile(new URL('../supabase/migrations/' + name + '.sql',import.meta.url),'utf8');
      await db.exec(sql.replaceAll('clock_timestamp()', "current_setting('test.day')::timestamptz")
                       .replaceAll('statement_timestamp()', "current_setting('test.day')::timestamptz"));
    }
    const baseline = (await scores()).prize;
    assert.equal(baseline.label,'50,000 TREE');
    const assets = (await db.query("select * from private.canopy_dash_assets where symbol <> 'TREE' order by symbol")).rows;
    assert.deepEqual(assets.map(a => [a.symbol,a.decimals]),[['SUI',9],['SUITRUMP',6],['USDC',6],['VICTORY',6],['XAUM',9],['wBTC',8]]);
    let index=10;
    for (const {coin_type:type, symbol, decimals} of assets) {
      const day = '2026-12-' + index++;
      const raw='1', amount='0.'+'0'.repeat(decimals-1)+'1';
      await assert.rejects(schedule(day,type,amount+'1'));
      await assert.rejects(schedule(day,type,'0'));
      assert.equal((await schedule(day,type,amount)).label,amount+' '+symbol);
      await db.exec("set test.day='"+day+"T12:00:00Z'");
      assert.equal((await keeper('terms')).tokenType,type);
      await assert.rejects(schedule(day,type,'1'));
      await keeper('open',{day,tokenType:baseline.tokenType,availableRaw:'50000000000'});
      await keeper('open',{day,tokenType:type,availableRaw:'0'});
      assert.equal(await one('select count(*) v from private.canopy_dash_rounds where day=$1',[day]),0);
      await keeper('open',{day,tokenType:type,availableRaw:raw});
      assert.equal((await scores()).prize.label,amount+' '+symbol);
      await db.query('insert into private.canopy_dash_runs(day,wallet,receipt,started,points,score_at) values($1,$2,$3,1000,10,85)',[day,wallet,day]);
      await db.exec("set test.day='2026-12-"+index+"T00:01:00Z'");
      const award=await keeper('next');
      assert.deepEqual([award.tokenType,award.amountRaw],[type,raw]);
      let registered=0;
      await settleCanopyDash({rpc:keeper, available:async()=> '0', verify:async()=>{},
        chain:{executeDraw:async()=>({winningTicket:'0'}),registerWinner:async(snapshot,winner,amountRaw,token)=>{
          assert.equal(token,type);assert.equal(amountRaw,raw);registered++;
          return {digest,winner,amountRaw};
        }}});
      assert.equal(registered,1);
      const short=type.replace(/^0x0+(?=2::)/,'0x');
      const input={packageId:pkg,onchainDrawId:award.onchainDrawId,wallet,tokenType:type,amountRaw:raw,transaction:{
        digest,effects:{status:'success'},events:[{type:pkg+'::prize_pool::PrizeClaimed<'+short+'>',
        json:{winner:wallet,amount:raw,draw_id:[...Buffer.from(award.onchainDrawId)]}}]}};
      assert.equal(verifyTreeRaffleClaimTransaction(input).wallet,wallet);
      assert.throws(()=>verifyTreeRaffleClaimTransaction({...input,tokenType:baseline.tokenType}));
      assert.throws(()=>verifyTreeRaffleClaimTransaction({...input,amountRaw:'2'}));
      const read=async (_,v)=>v.after===undefined?{object:{asMoveObject:{contents:{json:{unreserved_balances:{id:wallet}}}}}}:
        {address:{dynamicFields:{nodes:[{name:{type:{repr:pkg+'::prize_pool::TokenKey<'+short+'>'}},value:{json:raw}}],pageInfo:{hasNextPage:false}}}};
      assert.equal(await availablePrizeRaw(type,read),raw);
      await db.exec("set test.day='"+day+"T23:59:00Z'");
    }
    await db.exec('set role authenticated');
    await assert.rejects(schedule('2027-01-01',assets[0].coin_type,'1'),/permission denied/);
  } finally {await db.close();}
});
