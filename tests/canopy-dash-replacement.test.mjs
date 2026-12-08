import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '../vendor/arcade-monthly/node_modules/@electric-sql/pglite/dist/index.js';
import {JSDOM} from '../vendor/arcade-monthly/node_modules/jsdom/lib/api.js';
import {mountChallengeEntry} from '../dapp/canopy-dash/challenge-entry.mjs';

test('retire the unopened quiz while preserving the final window, history and pending awards',async()=>{
  const db=new PGlite();
  await db.exec(`
    create schema private; create role anon; create role authenticated; create role service_role;
    create table private.tree_knowledge_trial_rounds(round_id text,state text,challenge_opens_at timestamptz,
      purchase_window_opens_at timestamptz,resolved_at timestamptz,updated_at timestamptz);
    create table private.tree_knowledge_trial_passes(round_id text);
    create table private.tree_knowledge_trial_attempts(round_id text);
    create table private.tree_knowledge_trial_awards(round_id text);
    create table private.canopy_dash_rounds(day date);
    create function public.read_tree_knowledge_trial_round_setup_v1(p_round_id text) returns jsonb language sql as
      $$select jsonb_build_object('roundId',round_id,'state',state) from private.tree_knowledge_trial_rounds where round_id=p_round_id$$;
    insert into private.tree_knowledge_trial_rounds(round_id,state,challenge_opens_at,purchase_window_opens_at) values
      ('knowledge:2026-12-08','open','2026-12-08','2026-12-08'),('knowledge:2026-12-09','open','2026-12-09','2099-12-09');
    insert into private.tree_knowledge_trial_awards values('knowledge:2026-09-10');
  `);
  const migration=await readFile(new URL('../supabase/migrations/20261208132756_replace_quiz_with_canopy_dash.sql',import.meta.url),'utf8');
  await db.exec('begin;'+migration+'commit;');
  const setup=async id=>(await db.query('select public.read_tree_knowledge_trial_round_setup_v1($1) as value',['knowledge:'+id])).rows[0].value;
  assert.equal((await setup('2026-12-08')).state,'open');
  assert.equal((await setup('2026-12-09')).state,'cancelled');
  assert.equal((await setup('2027-01-01')).state,'retired');
  assert.equal((await db.query('select count(*) from private.tree_knowledge_trial_awards')).rows[0].count,1);
  await assert.rejects(db.exec("update private.tree_knowledge_trial_rounds set state='open' where round_id='knowledge:2026-12-09'"));
  await assert.rejects(db.exec("insert into private.canopy_dash_rounds values('2026-12-08')"));
  await db.exec("insert into private.canopy_dash_rounds values('2026-12-09')");
  await db.close();
});

test('old bookmark opens the game and the archive keeps claim history accessible',async()=>{
  const html=await readFile(new URL('../dapp/index.html',import.meta.url),'utf8');
  const dom=new JSDOM(html,{url:'https://tree-token.xyz/dapp/'});
  globalThis.window=dom.window;globalThis.document=dom.window.document;
  try {
    const target=[];
    globalThis.location={hash:'#canopy-draw',search:'',replace:path=>target.push(path)};
    const root=document.querySelector('#canopy-draw');
    mountChallengeEntry(root);
    assert.deepEqual(target,['/dapp/canopy-dash/']);
    location.search='?challenge=history';
    assert.equal(mountChallengeEntry(root).archive,true);
    assert.equal(target.length,1);
    assert.equal(document.querySelectorAll('.app-nav a[href="/dapp/canopy-dash/"]').length,1);
    assert.match(document.querySelector('.app-nav a[href="/dapp/canopy-dash/"]').textContent,/Win Crypto/);
    assert.equal(document.querySelector('#knowledgeStandingsPanel').hidden,false);
    assert.equal(window.getComputedStyle(document.querySelector('#knowledgeTrialStartCard')).display,'none');
    assert.equal(window.getComputedStyle(document.querySelector('#raffleWeeklyPanel')).display,'none');
  } finally {dom.window.close();delete globalThis.window;delete globalThis.document;delete globalThis.location;}
});
