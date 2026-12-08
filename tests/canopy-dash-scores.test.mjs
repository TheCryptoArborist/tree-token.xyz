import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '../vendor/arcade-monthly/node_modules/@electric-sql/pglite/dist/index.js';
import { JSDOM } from '../vendor/arcade-monthly/node_modules/jsdom/lib/api.js';
import { createDashHandler } from '../netlify/canopy-functions/canopy-dash.mjs';
import { badges, badgeShelf, trackBest } from '../dapp/canopy-dash/badges.mjs';

test('finished ranked scores follow prize tie order and all-time personal best survives rollover', async () => {
  const db = new PGlite();
  try {
    await db.exec('create schema private;create role anon;create role authenticated;create role service_role;');
    const dir = new URL('../supabase/migrations/',import.meta.url);
    const migrations = await readdir(dir);
    for (const suffix of ['canopy_dash_ranked.sql','canopy_dash_scores.sql']) {
      await db.exec(await readFile(new URL(migrations.find(path => path.endsWith(suffix)),dir),'utf8'));
    }
    const addresses = ['a','b','c','d'].map(char => '0x'+char.repeat(64));
    await db.exec("insert into private.canopy_dash_rounds(day) values(current_date),(current_date-1)");
    for (const [i,days,points,at,elapsed] of [[0,0,100,2800,40000],[1,0,100,2000,40000],[2,0,200,1800,5000],[0,1,220,15000,86400000]]) {
      await db.query("insert into private.canopy_dash_runs(day,wallet,receipt,started,points,score_at) values(current_date-$1::int,$2,$3,$4,$5,$6)",
        [days,addresses[i],i+'-'+days,Date.now()-elapsed,points,at]);
    }
    const handler=createDashHandler({env:{},store:async(op,token,{wallet})=>{
      assert.equal(op,'scores');
      return (await db.query('select public.canopy_dash_scores_v1($1) as result',[wallet])).rows[0].result;
    }});
    const get=async(action)=>handler(new Request('https://tree-token.xyz/api/canopy-dash?action='+action));
    const board=await (await get('leaderboard')).json();
    assert.deepEqual(board.board,[{wallet:addresses[1],score:100},{wallet:addresses[0],score:100}]);
    for (const [i,best] of [[0,220],[1,100],[2,null],[3,null]]) {
      assert.deepEqual(await (await get('record&wallet='+addresses[i])).json(),{wallet:addresses[i],best});
    }
    assert.equal((await get('record&wallet=invalid')).status,400);
    assert.equal((await db.query("select has_function_privilege('anon','public.canopy_dash_scores_v1(text)','execute') as granted")).rows[0].granted,false);
  } finally { await db.close(); }
});
test('badges unlock at inclusive milestones and a delayed lookup cannot leak to another wallet',async()=>{
  const unblocks=[];
  const renders=[];
  const sync=trackBest((...state)=>renders.push(state),()=>new Promise(resolve=>unblocks.push(resolve)));
  const a=sync('first'),b=sync('second');
  unblocks[1](30);await b;unblocks[0](200);await a;
  assert.deepEqual(renders.at(-1),['second',30,'ready']);
  const dom=new JSDOM('<section></section>'),host=dom.window.document.querySelector('section');
  const saved=global.fetch;
  try {
    let best;
    global.fetch=async()=>Response.json({wallet:'test',best});
    const refresh=badgeShelf(host);
    for(const score of [0,29,30,99,100,199,200,320]){
      best=score;await refresh('test',true);
      assert.deepEqual([...host.querySelectorAll('.earned strong')].map(e=>e.textContent),badges.filter(b=>b.points<=score).map(b=>b.name));
    }
    await refresh(null);
    assert.equal(host.querySelectorAll('.earned').length,0);
  } finally {global.fetch=saved;dom.window.close();}
});
