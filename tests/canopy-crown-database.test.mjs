import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { PGlite } from "../vendor/arcade-events/node_modules/@electric-sql/pglite/dist/index.js";
import { initialState, transition } from "../scripts/canopy-crown/domain.mjs";
test("transactional ledger rolls back receipt conflicts, rejects stale versions, protects private records and audits once", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon;create role authenticated;create role service_role bypassrls;",
    );
    for (const f of [
      "tests/fixtures/arcade-monthly/growth.sql",
      "supabase/migrations/20261111172957_arcade_event_foundation.sql",
      "supabase/migrations/20261111222359_arcade_event_usdc_terms.sql",
      "docs/canopy-crown/schema-candidate.sql",
    ])
      await db.exec(fs.readFileSync(f, "utf8"));
    const wallet = "0x" + "a".repeat(64);
    let s = initialState();
    const commit = (state, version, receipts = [], action = "intent") =>
      db.query("select public.canopy_crown_commit_v1($1,$2,$3,$4,$5) as v", [
        version,
        JSON.stringify(state),
        JSON.stringify(receipts),
        wallet,
        action,
      ]);
    const next = transition(
      s,
      "intent",
      {},
      { wallet, id: "intent", now: Date.parse(s.startsAt), eligible: true },
    ).state;
    await db.exec("set role service_role");
    await commit(next, 0);
    await assert.rejects(commit(next, 0), /version-conflict/);
    s = { ...next, version: 2 };
    await commit(s, 1, [{ digest: "d".repeat(40), kind: "entry" }]);
    await assert.rejects(
      commit({ ...s, version: 3 }, 2, [
        { digest: "d".repeat(40), kind: "entry" },
      ]),
      /duplicate key/,
    );
    assert.equal(
      (await db.query("select public.canopy_crown_read_v1() as v")).rows[0].v
        .version,
      2,
    );
    assert.equal(
      (await db.query("select count(*)::int n from private.canopy_crown_audit"))
        .rows[0].n,
      2,
    );
    await assert.rejects(
      commit({ ...s, version: 3 }, 2, [], "finalize"),
      /organizer-required/,
    );
    await assert.rejects(commit({ ...s, version: 3 }, 2, [], "verify-score"), /organizer-required/);
    await db.exec("reset role");
    for (const role of ["anon", "authenticated"]) {
      assert.equal(
        (
          await db.query(
            "select has_function_privilege($1,'public.canopy_crown_commit_v1(integer,jsonb,jsonb,text,text)','execute') ok",
            [role],
          )
        ).rows[0].ok,
        false,
      );
      await db.exec("set role " + role);
      await assert.rejects(
        db.query("select * from private.canopy_crown_state"),
        /permission denied/,
      );
      await db.exec("reset role");
    }
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from pg_class c join pg_namespace n on c.relnamespace=n.oid where n.nspname='private' and c.relname like 'canopy_crown_%' and c.relrowsecurity",
        )
      ).rows[0].n,
      3,
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from private.arcade_event_drafts",
        )
      ).rows[0].n,
      0,
    );
  } finally {
    await db.close();
  }
});

test("minimal staging prerequisites create empty service-only storage without legacy event changes", async()=>{
 const db=new PGlite();try{
  await db.exec("create role anon;create role authenticated;create role service_role bypassrls;");
  for(const file of ['tests/fixtures/arcade-monthly/growth.sql','docs/canopy-crown/staging-prerequisites.sql','docs/canopy-crown/schema-candidate.sql'])await db.exec(fs.readFileSync(file,'utf8'));
  assert.equal((await db.query('select count(*)::int n from private.arcade_event_organizers')).rows[0].n,0);
  await db.exec('set role service_role');
  assert.equal((await db.query('select public.canopy_crown_read_v1() v')).rows[0].v,null);
  assert.deepEqual((await db.query('select private.arcade_event_terms_v2() v')).rows[0].v,initialState().terms);
  await db.exec('reset role');
  for(const role of ['anon','authenticated'])for(const name of ['canopy_crown_read_v1()','canopy_crown_organizer_v1(text,text)','canopy_crown_commit_v1(integer,jsonb,jsonb,text,text)'])assert.equal((await db.query("select has_function_privilege($1,$2,'EXECUTE') ok",[role,'public.'+name])).rows[0].ok,false);
 }finally{await db.close();}
});
